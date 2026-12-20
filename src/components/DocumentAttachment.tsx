import { useEffect, useState, useRef } from 'react';
import { api } from '../api';
import { maxAttachmentBytes } from '../../shared/documentVault';
import type { AttachmentInfo } from '../../shared/documentVault';

const allowedExtensions: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  txt: 'text/plain'
};
export function DocumentAttachment({
  documentId,
  onChanged,
  onBusy,
  onUseNotes
}: {
  documentId: string;
  onChanged: () => void;
  onBusy: (busy: boolean) => void;
  onUseNotes: (notes: string) => void;
}) {
  const [info, setInfo] = useState<AttachmentInfo | null | undefined>(undefined);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [preview, setPreview] = useState<string | null>(null);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      onBusy(false);
    };
  }, []);
  useEffect(() => {
    let current = true;
    setInfo(undefined);
    setError('');
    setPreview(null);
    void api
      .documentFileInfo(documentId)
      .then((value) => {
        if (current) setInfo(value);
      })
      .catch((reason: unknown) => {
        if (current)
          setError(reason instanceof Error ? reason.message : 'Could not load attachment.');
      });
    return () => {
      current = false;
    };
  }, [documentId, reload]);
  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    onBusy(true);
    setError('');
    try {
      await action();
    } catch (reason) {
      if (active.current)
        setError(
          reason instanceof Error ? reason.message : 'Could not complete attachment action.'
        );
    } finally {
      if (active.current) {
        setBusy(false);
        onBusy(false);
      }
    }
  };
  const upload = () =>
    void run(async () => {
      if (!file) return;
      if (file.size === 0 || file.size > maxAttachmentBytes)
        throw new Error('Choose a non-empty file no larger than 768 KiB.');
      const mime =
        file.type || allowedExtensions[file.name.split('.').pop()?.toLowerCase() ?? ''] || '';
      const result = await api.uploadDocumentFile(documentId, file, mime);
      if (active.current) {
        setInfo(result);
        setFile(null);
        setPreview(null);
        onChanged();
      }
    });
  const remove = () =>
    void run(async () => {
      if (
        !info ||
        !window.confirm(
          'Permanently remove the attached file? The document record and its notes will be kept.'
        )
      )
        return;
      await api.removeDocumentFile(documentId, info.version);
      if (active.current) {
        setInfo(null);
        setPreview(null);
        onChanged();
      }
    });
  const review = () =>
    void run(async () => {
      if (info?.mimeType !== 'text/plain') return;
      const response = await fetch(`/api/documents/${documentId}/file`, {
        credentials: 'include',
        cache: 'no-store'
      });
      if (!response.ok) throw new Error('Could not retrieve the text attachment.');
      if (response.headers.get('ETag') !== `"${info.version}"`)
        throw new Error('Attachment changed. Refresh before reviewing the new file.');
      const text = await response.text();
      if (active.current) setPreview(text.slice(0, 1800));
    });
  return (
    <section className="planner-form" aria-label="Private document attachment">
      <h3>Private attachment</h3>
      <p className="planner-detail">
        One PDF, PNG, JPEG or UTF-8 text file, up to 768 KiB. Shared only within your authenticated
        household. Larger files and automatic PDF or image extraction are not supported yet.
      </p>
      {error ? (
        <p role="alert" className="form-error">
          {error}{' '}
          <button
            type="button"
            className="text-button pressable"
            disabled={busy}
            onClick={() => setReload((value) => value + 1)}
          >
            Retry
          </button>
        </p>
      ) : null}
      {info === undefined && !error ? <p role="status">Checking attachment…</p> : null}
      {info === null ? (
        <>
          <label className="field-label">
            Choose a file
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.txt,application/pdf,image/png,image/jpeg,text/plain"
              disabled={busy}
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
          </label>
          <button
            className="small-primary pressable"
            type="button"
            disabled={busy || !file}
            onClick={upload}
          >
            {busy ? 'Uploading…' : 'Attach file'}
          </button>
        </>
      ) : null}
      {info ? (
        <>
          <div className="planner-row">
            <div className="planner-row-main">
              <strong>{info.filename}</strong>
              <span className="planner-detail">
                {Math.ceil(info.sizeBytes / 1024)} KiB · Uploaded {info.uploadedAt.slice(0, 10)}
              </span>
            </div>
            <a href={`/api/documents/${documentId}/file`} download={info.filename}>
              Download file
            </a>
          </div>
          <div className="planner-actions">
            {info.mimeType === 'text/plain' ? (
              <button
                type="button"
                className="text-button pressable"
                disabled={busy}
                onClick={review}
              >
                Review text
              </button>
            ) : null}
            <button
              type="button"
              className="text-button danger-text pressable"
              disabled={busy}
              onClick={remove}
            >
              Remove file
            </button>
          </div>
        </>
      ) : null}
      {preview !== null && info ? (
        <>
          <label className="field-label">
            Text preview (first 1,800 characters)
            <textarea readOnly rows={5} value={preview} />
          </label>
          <p className="planner-detail">
            Review the text before using it as notes. Saved notes can be searched and used by Casa
            Brain. Do not save credentials or secrets in notes.
          </p>
          <button
            type="button"
            className="small-primary pressable"
            data-dirties-sheet
            onClick={() =>
              onUseNotes(('Reviewed from ' + info.filename + ':\n' + preview).slice(0, 2000))
            }
          >
            Use reviewed text as notes
          </button>
        </>
      ) : null}
    </section>
  );
}
