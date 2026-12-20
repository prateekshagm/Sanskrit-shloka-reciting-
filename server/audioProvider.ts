import crypto from 'crypto';
import type {
  AudioSourceKind,
  RecitationStyle,
  VoiceProfile,
} from '../src/types/shloka';
import { audioAi, ensureGeminiConfigured } from './gemini';

export interface SynthesisRequest {
  text: string;
  languageHint: 'sa-IN' | 'en-US';
  style: RecitationStyle;
  voice: VoiceProfile;
  verifiedRecordingUrl?: string;
}

export interface SynthesisResult {
  sourceKind: AudioSourceKind;
  providerName: string;
  honestyLabel: string;
  mimeType: string;
  audioBase64?: string;
  audioUrl?: string;
  cached?: boolean;
  notice?: string;
}

export interface AudioProvider {
  readonly name: string;
  synthesize(req: SynthesisRequest): Promise<SynthesisResult>;
}

const audioCache = new Map<string, { base64: string; mimeType: string; createdAt: number }>();
const MAX_CACHE_ENTRIES = 60;

function makeCacheKey(req: SynthesisRequest): string {
  return crypto
    .createHash('sha256')
    .update(`${req.languageHint}|${req.style}|${req.voice}|${req.text}`)
    .digest('hex');
}

function getStyleDirection(style: RecitationStyle, languageHint: 'sa-IN' | 'en-US'): string {
  if (languageHint === 'en-US') {
    return 'Warm, calm, patient Sanskrit teacher speaking clear, measured English';
  }
  switch (style) {
    case 'traditional_chant':
      return 'Serene, measured, dignified Sanskrit verse recitation with clear vowel length, crisp aspirated and retroflex consonants, gentle rhythmic cadence, and respectful pauses at dandas';
    case 'slow_learning':
      return 'Very slow, patient Sanskrit pedagogical recitation for learners; articulate every syllable, long vowel, anusvara, and visarga distinctly with clear pauses between words';
    case 'clear_reading':
    default:
      return 'Clear, calm, articulate Sanskrit prose reading at a comfortable study pace with accurate pronunciation and natural pauses';
  }
}

export class RecordedAudioProvider implements AudioProvider {
  readonly name = 'Verified Recorded Chanting Provider';

  async synthesize(req: SynthesisRequest): Promise<SynthesisResult> {
    if (!req.verifiedRecordingUrl) {
      throw new Error('No verified recording URL attached to this verse.');
    }
    return {
      sourceKind: 'verified_recording',
      providerName: this.name,
      honestyLabel: 'Verified Human Recording',
      mimeType: 'audio/mpeg',
      audioUrl: req.verifiedRecordingUrl,
    };
  }
}

export class GeminiTtsProvider implements AudioProvider {
  readonly name = 'Gemini 3.8 Flash-Lite TTS';

  async synthesize(req: SynthesisRequest): Promise<SynthesisResult> {
    const check = ensureGeminiConfigured();
    if (!check.ok) {
      return {
        sourceKind: 'browser_fallback',
        providerName: 'Browser Speech Fallback',
        honestyLabel: 'Synthesized Fallback (Server TTS key unavailable)',
        mimeType: 'none',
        notice: check.message,
      };
    }

    const cacheKey = makeCacheKey(req);
    const cached = audioCache.get(cacheKey);
    if (cached) {
      return {
        sourceKind: 'gemini_tts_synthesis',
        providerName: this.name,
        honestyLabel: 'AI-Synthesized Recitation (Gemini TTS · not lineage chanting)',
        mimeType: cached.mimeType,
        audioBase64: cached.base64,
        cached: true,
      };
    }

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: req.text,
          annotations: [
            {
              type: 'speech_metadata',
              style: getStyleDirection(req.style, req.languageHint),
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: req.languageHint === 'sa-IN' ? 'hi-IN' : 'en-US',
            voice: req.voice || 'Charon',
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      throw new Error('TTS provider returned no audio payload.');
    }

    const mimeType = audio.mime_type || 'audio/wav';
    if (audioCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = audioCache.keys().next().value;
      if (oldestKey) audioCache.delete(oldestKey);
    }
    audioCache.set(cacheKey, {
      base64: audio.data,
      mimeType,
      createdAt: Date.now(),
    });

    return {
      sourceKind: 'gemini_tts_synthesis',
      providerName: this.name,
      honestyLabel:
        req.languageHint === 'sa-IN'
          ? 'AI-Synthesized Recitation (Gemini TTS · not a human Vedic recording)'
          : 'AI-Synthesized Teacher Voice (Gemini TTS)',
      mimeType,
      audioBase64: audio.data,
      cached: false,
    };
  }
}

export class ModularAudioRouter {
  private readonly recorded = new RecordedAudioProvider();
  private readonly geminiTts = new GeminiTtsProvider();

  async generate(req: SynthesisRequest): Promise<SynthesisResult> {
    if (req.verifiedRecordingUrl && /^https?:\/\//i.test(req.verifiedRecordingUrl)) {
      return this.recorded.synthesize(req);
    }
    return this.geminiTts.synthesize(req);
  }
}
