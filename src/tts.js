/**
 * Vietnamese Text-to-Speech reader using Web Speech API.
 */
export class VoiceReader {
  constructor({ onStateChange } = {}) {
    this.supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
    this.onStateChange = onStateChange;
    this.rate = 1.0;
    this.speaking = false;
    this.paused = false;
    this.currentPage = null;
    this.voice = null;

    if (this.supported) {
      this._loadVoice();
      window.speechSynthesis.addEventListener?.('voiceschanged', () => this._loadVoice());
    }
  }

  _loadVoice() {
    if (!this.supported) return;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return;

    const viVoices = voices.filter((v) => v.lang?.toLowerCase().startsWith('vi'));
    this.voice =
      viVoices.find((v) => /hoaimy|google|linh|natural|online/i.test(v.name)) ||
      viVoices[0] ||
      null;
  }

  cleanTextForSpeech(rawText) {
    return String(rawText || '')
      .replace(/THỦ DẦU MỘT\s*[–-]\s*DẤU ẤN NĂM 2026/gi, '')
      .replace(/^\s*\d+\s+/g, '')
      .replace(/\s+\d+\s*$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  speak(rawText, pageNum) {
    if (!this.supported) return false;
    this.stop();

    const text = this.cleanTextForSpeech(rawText);
    if (!text || text.length < 4) return false;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'vi-VN';
    utterance.rate = this.rate;
    utterance.pitch = 1;
    if (this.voice) {
      utterance.voice = this.voice;
    }

    utterance.onstart = () => {
      this.speaking = true;
      this.paused = false;
      this.currentPage = pageNum;
      this._emit();
    };

    utterance.onend = () => {
      this.speaking = false;
      this.paused = false;
      this.currentPage = null;
      this._emit();
    };

    utterance.onerror = () => {
      this.speaking = false;
      this.paused = false;
      this.currentPage = null;
      this._emit();
    };

    window.speechSynthesis.speak(utterance);
    return true;
  }

  togglePause() {
    if (!this.supported || !this.speaking) return;
    if (this.paused) {
      window.speechSynthesis.resume();
      this.paused = false;
    } else {
      window.speechSynthesis.pause();
      this.paused = true;
    }
    this._emit();
  }

  setRate(nextRate) {
    this.rate = nextRate;
    this._emit();
  }

  stop() {
    if (!this.supported) return;
    window.speechSynthesis.cancel();
    this.speaking = false;
    this.paused = false;
    this.currentPage = null;
    this._emit();
  }

  _emit() {
    this.onStateChange?.({
      speaking: this.speaking,
      paused: this.paused,
      rate: this.rate,
      page: this.currentPage,
    });
  }
}
