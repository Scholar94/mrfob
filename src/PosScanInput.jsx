import React, { useState } from "react";

// Keyboard-wedge barcode scanners (USB/Bluetooth) type the code and press Enter, so a focused text field is all that is needed.
export default function PosScanInput({ onScan }) {
  const [value, setValue] = useState("");
  function submit() { const code = value.trim(); if (!code) return; onScan(code); setValue(""); }
  return <div className="pos-scan" data-testid="pos-scan">
    <label>Scan barcode or type product code
      <input value={value} autoComplete="off" spellCheck="false" maxLength={64} placeholder="Scan now…" aria-label="Scan barcode or type product code"
        onChange={e => setValue(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); submit(); } }} /></label>
    <button type="button" onClick={submit}>Add scanned item</button>
  </div>;
}
