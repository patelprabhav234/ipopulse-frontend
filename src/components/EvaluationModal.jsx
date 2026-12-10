import { useState } from 'react';
import { X } from 'lucide-react';

function toNullableNum(val) {
  if (val === '' || val === null || val === undefined) return null;
  const n = Number(val);
  return Number.isNaN(n) ? null : n;
}

export default function EvaluationModal({ evaluation, listingPrice, onClose, onSave, saving }) {
  const [form, setForm] = useState({
    gmpAmount: evaluation?.gmpAmount ?? 0,
    peRatio: evaluation?.peRatio ?? '',
    peerAvgPe: evaluation?.peerAvgPe ?? '',
    ebitdaMarginPct: evaluation?.ebitdaMarginPct ?? '',
    debtToEquity: evaluation?.debtToEquity ?? '',
    roNwPct: evaluation?.roNwPct ?? '',
    revenueFy1: evaluation?.revenueFy1 ?? '',
    revenueFy2: evaluation?.revenueFy2 ?? '',
    revenueFy3: evaluation?.revenueFy3 ?? '',
    patFy1: evaluation?.patFy1 ?? '',
    patFy2: evaluation?.patFy2 ?? '',
    patFy3: evaluation?.patFy3 ?? '',
    listingPrice: listingPrice ?? '',
    strengthsText: (evaluation?.strengths || []).join('\n'),
    redFlagsText: (evaluation?.redFlags || []).join('\n'),
    analystNotes: evaluation?.analystNotes ?? '',
  });

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      gmpAmount: Number(form.gmpAmount || 0),
      peRatio: toNullableNum(form.peRatio),
      peerAvgPe: toNullableNum(form.peerAvgPe),
      ebitdaMarginPct: toNullableNum(form.ebitdaMarginPct),
      debtToEquity: toNullableNum(form.debtToEquity),
      roNwPct: toNullableNum(form.roNwPct),
      revenueFy1: toNullableNum(form.revenueFy1),
      revenueFy2: toNullableNum(form.revenueFy2),
      revenueFy3: toNullableNum(form.revenueFy3),
      patFy1: toNullableNum(form.patFy1),
      patFy2: toNullableNum(form.patFy2),
      patFy3: toNullableNum(form.patFy3),
      listingPrice: toNullableNum(form.listingPrice),
      strengths: form.strengthsText.split('\n').map((s) => s.trim()).filter(Boolean),
      redFlags: form.redFlagsText.split('\n').map((s) => s.trim()).filter(Boolean),
      analystNotes: form.analystNotes.trim() || null,
    };
    onSave(payload);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Edit IPO Evaluation">
      <div className="modal-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Update GMP &amp; Fundamental Evaluation</h2>
          <button type="button" className="btn" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="form-grid">
            <div className="form-field">
              <label>GMP (₹ per share)</label>
              <input type="number" step="0.01" value={form.gmpAmount} onChange={handleChange('gmpAmount')} />
            </div>
            <div className="form-field">
              <label>Issue P/E Ratio</label>
              <input type="number" step="0.01" value={form.peRatio} onChange={handleChange('peRatio')} />
            </div>
            <div className="form-field">
              <label>Peer Avg P/E</label>
              <input type="number" step="0.01" value={form.peerAvgPe} onChange={handleChange('peerAvgPe')} />
            </div>
            <div className="form-field">
              <label>EBITDA Margin (%)</label>
              <input type="number" step="0.01" value={form.ebitdaMarginPct} onChange={handleChange('ebitdaMarginPct')} />
            </div>
            <div className="form-field">
              <label>Debt / Equity</label>
              <input type="number" step="0.01" value={form.debtToEquity} onChange={handleChange('debtToEquity')} />
            </div>
            <div className="form-field">
              <label>RoNW (%)</label>
              <input type="number" step="0.01" value={form.roNwPct} onChange={handleChange('roNwPct')} />
            </div>
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label>Revenue FY-1 (Cr)</label>
              <input type="number" step="0.01" value={form.revenueFy1} onChange={handleChange('revenueFy1')} />
            </div>
            <div className="form-field">
              <label>Revenue FY-2 (Cr)</label>
              <input type="number" step="0.01" value={form.revenueFy2} onChange={handleChange('revenueFy2')} />
            </div>
            <div className="form-field">
              <label>Revenue FY-3 (Cr)</label>
              <input type="number" step="0.01" value={form.revenueFy3} onChange={handleChange('revenueFy3')} />
            </div>
            <div className="form-field">
              <label>PAT FY-1 (Cr)</label>
              <input type="number" step="0.01" value={form.patFy1} onChange={handleChange('patFy1')} />
            </div>
            <div className="form-field">
              <label>PAT FY-2 (Cr)</label>
              <input type="number" step="0.01" value={form.patFy2} onChange={handleChange('patFy2')} />
            </div>
            <div className="form-field">
              <label>PAT FY-3 (Cr)</label>
              <input type="number" step="0.01" value={form.patFy3} onChange={handleChange('patFy3')} />
            </div>
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label>Strengths (one per line)</label>
              <textarea rows={3} value={form.strengthsText} onChange={handleChange('strengthsText')} />
            </div>
            <div className="form-field">
              <label>Red Flags (one per line)</label>
              <textarea rows={3} value={form.redFlagsText} onChange={handleChange('redFlagsText')} />
            </div>
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label>Actual Listing Price (₹, optional)</label>
              <input type="number" step="0.01" value={form.listingPrice} onChange={handleChange('listingPrice')} />
            </div>
            <div className="form-field">
              <label>Analyst Notes</label>
              <input type="text" value={form.analystNotes} onChange={handleChange('analystNotes')} />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Evaluation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
