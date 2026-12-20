import { Check, Mic, Send, Square, X, Sparkles, LoaderCircle } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { api } from '../api';
import { BrowserSpeechInputAdapter } from '../speech/BrowserSpeechInputAdapter';
import type { CasaUiEffect } from '../types';
import type { Destination } from '../navigation';

const examples: Record<Destination, string> = {
  home: 'What needs doing today?',
  tasks: 'Add milk to the shopping list',
  calendar: 'What is on the schedule this week?',
  library: 'Find our home insurance policy',
  household: 'Who is in our household?'
};

export function CasaBar({
  onChanged,
  onEffect,
  destination = 'home'
}: {
  onChanged: () => void;
  onEffect: (effect: CasaUiEffect) => void;
  destination?: Destination;
}) {
  const speech = useMemo(() => new BrowserSpeechInputAdapter(), []);
  const [text, setText] = useState('');
  const [interim, setInterim] = useState('');
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState('');
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const finalTranscript = useRef('');

  const applyEffects = (effects: CasaUiEffect[] | undefined) => {
    for (const effect of effects ?? []) onEffect(effect);
  };

  const send = async () => {
    const message = text.trim();
    if (!message || busy) return;
    setBusy(true);
    setResult('Thinking…');
    setConfirmation(null);
    try {
      const response = await api.casa(message);
      setResult(response.message);
      setConfirmation(response.confirmationToken ?? null);
      applyEffects(response.effects);
      if (response.didWrite) onChanged();
      if (response.status === 'ok') {
        setText('');
      }
    } catch (error) {
      setResult(error instanceof Error ? error.message : 'Casa could not do that.');
    } finally {
      setBusy(false);
    }
  };

  const toggleListening = () => {
    if (listening) {
      speech.stop();
      setListening(false);
      return;
    }
    if (!speech.supported) {
      setResult('Voice input is not available in this browser.');
      return;
    }
    finalTranscript.current = text;
    setInterim('');
    setListening(true);
    speech.start({
      onInterim: setInterim,
      onFinal: (value) => {
        finalTranscript.current = `${finalTranscript.current} ${value}`.trim();
        setText(finalTranscript.current);
        setInterim('');
      },
      onEnd: () => setListening(false),
      onError: (message) => {
        setResult(message);
        setListening(false);
      }
    });
  };

  const confirm = async () => {
    if (!confirmation || busy) return;
    setBusy(true);
    try {
      const response = await api.confirmCasa(confirmation);
      setResult(response.message);
      setConfirmation(null);
      setText('');
      applyEffects(response.effects);
      if (response.didWrite) onChanged();
    } catch (error) {
      setResult(error instanceof Error ? error.message : 'Confirmation expired.');
      setConfirmation(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className={`casa-bar-shell ${listening ? 'listening' : ''}`} aria-label="Casa Bar">
      {result ? (
        <div className="casa-result" role="status">
          <div className="casa-result-heading">
            <strong>
              {busy ? (
                <LoaderCircle size={15} aria-hidden="true" />
              ) : (
                <Sparkles size={15} aria-hidden="true" />
              )}{' '}
              Casa
            </strong>
            {!confirmation && !busy ? (
              <button
                type="button"
                className="icon-button pressable"
                aria-label="Dismiss Casa response"
                onClick={() => setResult('')}
              >
                <X size={17} aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <span>{result}</span>
          {confirmation ? (
            <span className="confirmation-actions">
              <button
                type="button"
                className="compact-action pressable"
                disabled={busy}
                onClick={() => void confirm()}
                aria-label="Confirm action"
              >
                <Check size={17} /> Confirm
              </button>
              <button
                type="button"
                className="icon-button small pressable"
                disabled={busy}
                onClick={() => {
                  setConfirmation(null);
                  setResult('Action cancelled.');
                }}
                aria-label="Cancel action"
              >
                <X size={17} />
              </button>
            </span>
          ) : null}
        </div>
      ) : null}
      <div className="casa-bar">
        <Sparkles size={19} className="casa-input-symbol" aria-hidden="true" />
        <label className="sr-only" htmlFor="casa-input">
          Tell Casa what to do
        </label>
        <textarea
          id="casa-input"
          rows={1}
          value={interim ? `${text} ${interim}`.trim() : text}
          onChange={(event) => {
            setText(event.target.value);
            setInterim('');
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              void send();
            }
          }}
          placeholder={listening ? 'Listening…' : examples[destination]}
          aria-label="Tell Casa what to do"
        />
        {text.trim() && !listening ? (
          <button
            type="button"
            className="bar-action pressable"
            onClick={() => void send()}
            disabled={busy}
            aria-label="Send to Casa"
          >
            <Send size={19} />
          </button>
        ) : (
          <button
            type="button"
            className={`bar-action pressable ${listening ? 'active' : ''}`}
            onClick={toggleListening}
            aria-label={listening ? 'Stop listening' : 'Start voice input'}
          >
            {listening ? <Square size={17} fill="currentColor" /> : <Mic size={20} />}
          </button>
        )}
      </div>
    </aside>
  );
}
