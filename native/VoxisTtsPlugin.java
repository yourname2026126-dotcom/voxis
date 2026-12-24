package com.shi.voxis;

import android.content.res.AssetManager;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.k2fsa.sherpa.onnx.GeneratedAudio;
import com.k2fsa.sherpa.onnx.OfflineTts;
import com.k2fsa.sherpa.onnx.OfflineTtsConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsModelConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsVitsModelConfig;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * VOXIS 离线美音插件。
 * 模型文件由 CI 放进 android assets/tts/：
 *   en_US-lessac-medium.onnx（Piper 美式女声，22050Hz）
 *   tokens.txt、lexicon-en-us.txt
 * 全部在本机合成+播放，零联网。
 * JS: Capacitor.Plugins.VoxisTts.speak({text, rate}) / .stop() / .prepare()
 */
@CapacitorPlugin(name = "VoxisTts")
public class VoxisTtsPlugin extends Plugin {

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private OfflineTts tts;
    private AudioTrack track;
    private volatile int speakToken = 0;

    private synchronized OfflineTts ensureTts() {
        if (tts != null) return tts;
        AssetManager assets = getContext().getAssets();
        OfflineTtsVitsModelConfig vits = new OfflineTtsVitsModelConfig();
        vits.setModel("tts/en_US-lessac-medium.onnx");
        vits.setTokens("tts/tokens.txt");
        vits.setLexicon("tts/lexicon-en-us.txt");
        vits.setDataDir("");
        vits.setDictDir("");
        OfflineTtsModelConfig model = new OfflineTtsModelConfig();
        model.setVits(vits);
        model.setNumThreads(2);
        model.setDebug(false);
        model.setProvider("cpu");
        OfflineTtsConfig config = new OfflineTtsConfig();
        config.setModel(model);
        config.setRuleFsts("");
        config.setRuleFars("");
        config.setMaxNumSentences(1);
        config.setSilenceScale(0.2f);
        tts = new OfflineTts(assets, config);
        return tts;
    }

    /** 后台预热：App 打开就先把模型加载好，第一次点读不用等。 */
    @PluginMethod
    public void prepare(PluginCall call) {
        executor.execute(() -> {
            try {
                ensureTts();
                JSObject ret = new JSObject();
                ret.put("ready", true);
                call.resolve(ret);
            } catch (Throwable t) {
                call.reject("offline tts init failed: " + t.getMessage());
            }
        });
    }

    @PluginMethod
    public void speak(PluginCall call) {
        final String text = call.getString("text", "");
        final float rate = call.getFloat("rate", 1.0f);
        final int token = ++speakToken;
        stopTrack();
        if (text == null || text.trim().isEmpty()) {
            call.resolve();
            return;
        }
        executor.execute(() -> {
            try {
                if (token != speakToken) return; // 已被更新的朗读取代
                OfflineTts engine = ensureTts();
                GeneratedAudio audio = engine.generate(text, 0, rate > 0 ? rate : 1.0f);
                if (token != speakToken) return; // 合成期间被打断，不播旧的
                float[] samples = audio.getSamples();
                int sampleRate = audio.getSampleRate();
                if (samples == null || samples.length == 0 || sampleRate <= 0) return;
                play(samples, sampleRate, token);
            } catch (Throwable ignored) {
                // 合成失败不崩 App，JS 侧 resolve 后无声；用户可切英音系统声
            }
        });
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        speakToken++;
        stopTrack();
        call.resolve();
    }

    private synchronized void stopTrack() {
        if (track != null) {
            try {
                track.pause();
                track.flush();
                track.stop();
            } catch (Throwable ignored) {
            }
            try {
                track.release();
            } catch (Throwable ignored) {
            }
            track = null;
        }
    }

    private void play(float[] samples, int sampleRate, int token) {
        int minBuf = AudioTrack.getMinBufferSize(
                sampleRate, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_FLOAT);
        int bufSize = Math.max(minBuf, 8192);
        AudioTrack at = new AudioTrack.Builder()
                .setAudioAttributes(new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build())
                .setAudioFormat(new AudioFormat.Builder()
                        .setEncoding(AudioFormat.ENCODING_PCM_FLOAT)
                        .setSampleRate(sampleRate)
                        .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                        .build())
                .setBufferSizeInBytes(bufSize)
                .setTransferMode(AudioTrack.MODE_STREAM)
                .build();
        synchronized (this) {
            if (token != speakToken) {
                at.release();
                return;
            }
            track = at;
        }
        try {
            at.play();
            int offset = 0;
            while (offset < samples.length && token == speakToken) {
                int chunk = Math.min(4096, samples.length - offset);
                int written = at.write(samples, offset, chunk, AudioTrack.WRITE_BLOCKING);
                if (written < 0) break;
                offset += written;
            }
            // 等播完再释放（被 stop 时 token 变化，立刻退出）
            while (token == speakToken
                    && at.getPlaybackHeadPosition() < samples.length
                    && at.getPlayState() == AudioTrack.PLAYSTATE_PLAYING) {
                Thread.sleep(40);
            }
        } catch (Throwable ignored) {
        } finally {
            synchronized (this) {
                if (track == at) track = null;
            }
            try {
                at.stop();
            } catch (Throwable ignored) {
            }
            at.release();
        }
    }

    @Override
    protected void handleOnDestroy() {
        speakToken++;
        stopTrack();
        executor.shutdownNow();
        synchronized (this) {
            if (tts != null) {
                try {
                    tts.release();
                } catch (Throwable ignored) {
                }
                tts = null;
            }
        }
        super.handleOnDestroy();
    }
}
