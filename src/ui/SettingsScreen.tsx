import { useRef, useState } from 'react';
import type { Settings, Trip } from '../logic/types';
import { FACTS } from '../logic/data';
import { fmtPts, parseWhole } from '../logic/money';
import { addDays, todayISO } from '../logic/dates';
import { makeBackup, parseBackup } from '../storage/store';
import { TROUBLE_TEXT, cleanUrl, getStatus, troubleOf, type Live } from '../live/client';
import type { Status } from '../live/api';
import { fmtAge } from '../logic/dates';
import { Header } from './bits';
import type { Toast } from './App';

export function SettingsScreen({
  settings,
  trips,
  setSettings,
  live,
  setLive,
  workerStatus,
  setWorkerStatus,
  onImport,
  toast,
}: {
  settings: Settings;
  trips: Trip[];
  setSettings: (s: Settings) => void;
  live: Live | null;
  setLive: (l: Live | null) => void;
  workerStatus: Status | null;
  setWorkerStatus: (s: Status) => void;
  onImport: (s: Settings, t: Trip[]) => void;
  toast: (t: Toast) => void;
}) {
  const [balance, setBalance] = useState(String(settings.balance));
  const [homes, setHomes] = useState(settings.homeAirports.join(', '));
  const [good, setGood] = useState(String(settings.thresholds.good));
  const [poor, setPoor] = useState(String(settings.thresholds.poor));
  const [bonus, setBonus] = useState({ partnerId: FACTS.partners[0].id, pct: '25', ends: addDays(todayISO(), 14) });
  const file = useRef<HTMLInputElement>(null);
  const today = todayISO();

  const saveBalance = () => {
    const b = parseWhole(balance);
    if (b === null) return toast({ text: 'Balance must be a whole number' });
    setSettings({ ...settings, balance: b });
    toast({ text: `Balance set to ${fmtPts(b)}` });
  };
  const saveHomes = () => {
    const codes = homes.toUpperCase().split(/[\s,/]+/).filter((c) => /^[A-Z]{3}$/.test(c));
    if (codes.length === 0) return toast({ text: 'Enter 3-letter airport codes' });
    setSettings({ ...settings, homeAirports: codes });
    setHomes(codes.join(', '));
  };
  const saveThresholds = () => {
    const g = Number(good);
    const p = Number(poor);
    if (!(g > 0 && p > 0 && g > p)) return toast({ text: '"Good" must be above "poor"' });
    setSettings({ ...settings, thresholds: { good: g, poor: p } });
    toast({ text: 'Value lines saved' });
  };
  const addBonus = () => {
    const pct = parseWhole(bonus.pct);
    if (pct === null || pct <= 0 || pct > 200 || !bonus.ends) return toast({ text: 'Enter a bonus % and an end date' });
    setSettings({ ...settings, bonuses: [...settings.bonuses, { partnerId: bonus.partnerId, pct, ends: bonus.ends }] });
  };

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(makeBackup(settings, trips), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Fly-Bean-Backup-${today}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const importBackup = async (f: File) => {
    const b = parseBackup(await f.text());
    if (!b) return toast({ text: "That file isn't a Fly-Bean backup" });
    onImport({ ...settings, ...b.settings }, b.trips);
    setBalance(String(b.settings.balance));
  };

  const partnerName = (id: string) => FACTS.partners.find((p) => p.id === id)?.name ?? id;

  return (
    <>
      <Header title="Settings" sub="The knobs and dials" />

      <section className="part">
        <label>
          <span className="hand big-hand">Your Chase points</span>
          <input className="field num" inputMode="numeric" value={balance} onChange={(e) => setBalance(e.target.value)} onBlur={saveBalance} />
        </label>
        <p className="muted small">Stays on this device only.</p>
      </section>

      <section className="part">
        <label>
          <span className="hand big-hand">Home airports</span>
          <input className="field code" value={homes} onChange={(e) => setHomes(e.target.value)} onBlur={saveHomes} />
        </label>
      </section>

      <LivePrices live={live} setLive={setLive} status={workerStatus} setStatus={setWorkerStatus} />

      <section className="part">
        <h2 className="hand big-hand">Value lines (¢ per point)</h2>
        <div className="grid2">
          <label>
            <span className="label">Good at or above</span>
            <input className="field num" inputMode="decimal" value={good} onChange={(e) => setGood(e.target.value)} onBlur={saveThresholds} />
          </label>
          <label>
            <span className="label">Poor below</span>
            <input className="field num" inputMode="decimal" value={poor} onChange={(e) => setPoor(e.target.value)} onBlur={saveThresholds} />
          </label>
        </div>
      </section>

      <section className="part">
        <h2 className="hand big-hand">Transfer bonuses</h2>
        <p className="muted small">When Chase runs a bonus to a partner, add it here. It counts until its end date.</p>
        {settings.bonuses.length === 0 && <p className="small">None running.</p>}
        <ul className="plain">
          {settings.bonuses.map((b, i) => (
            <li key={`${b.partnerId}-${i}`} className={`bonus small ${b.ends < today ? 'expired' : ''}`}>
              <span>
                {partnerName(b.partnerId)} <span className="num">+{b.pct}%</span> until <span className="num">{b.ends}</span>
                {b.ends < today && ' (ended)'}
              </span>
              <button
                className="btn small ghost"
                aria-label={`Remove ${partnerName(b.partnerId)} bonus`}
                onClick={() => setSettings({ ...settings, bonuses: settings.bonuses.filter((_, j) => j !== i) })}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
        <div className="grid3">
          <label>
            <span className="label">Partner</span>
            <select className="field" value={bonus.partnerId} onChange={(e) => setBonus({ ...bonus, partnerId: e.target.value })}>
              {FACTS.partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">Bonus %</span>
            <input className="field num" inputMode="numeric" value={bonus.pct} onChange={(e) => setBonus({ ...bonus, pct: e.target.value })} />
          </label>
          <label>
            <span className="label">Ends</span>
            <input className="field num" type="date" value={bonus.ends} onChange={(e) => setBonus({ ...bonus, ends: e.target.value })} />
          </label>
        </div>
        <button className="btn small sec" onClick={addBonus}>
          Add bonus
        </button>
      </section>

      <section className="part">
        <h2 className="hand big-hand">Backup</h2>
        <p className="muted small">Safari can clear site data after 7 days without a visit unless Fly-Bean is on the Home Screen.</p>
        <div className="actions">
          <button className="btn small sec" onClick={exportBackup}>
            Export JSON
          </button>
          <button className="btn small sec" onClick={() => file.current?.click()}>
            Import JSON
          </button>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) importBackup(f);
              e.target.value = '';
            }}
          />
        </div>
      </section>

      <p className="muted xsmall fine">
        Fly-Bean · build {__BUILD__} · facts reviewed {FACTS.lastReviewed}. Compares only: it never moves points or books.
      </p>
    </>
  );
}

function LivePrices({ live, setLive, status, setStatus }: { live: Live | null; setLive: (l: Live | null) => void; status: Status | null; setStatus: (s: Status) => void }) {
  const [url, setUrl] = useState(live?.url ?? '');
  const [passcode, setPasscode] = useState(live?.passcode ?? '');
  const [busy, setBusy] = useState(false);
  const [says, setSays] = useState<{ ok: boolean; text: string } | null>(null);

  const test = async () => {
    const clean = cleanUrl(url);
    if (!clean) return setSays({ ok: false, text: 'The address should look like https://fly-bean.your-name.workers.dev' });
    if (!passcode.trim()) return setSays({ ok: false, text: 'Type the passcode too.' });
    const next = { url: clean, passcode: passcode.trim() };
    setBusy(true);
    setSays(null);
    try {
      const s = await getStatus(next);
      setUrl(clean);
      if (live?.url !== next.url || live.passcode !== next.passcode) setLive(next);
      setStatus(s);
      setSays(s.problem ? { ok: false, text: `Connected, but: ${TROUBLE_TEXT[s.problem]}` } : { ok: true, text: 'Connected and saved.' });
    } catch (e) {
      setSays({ ok: false, text: TROUBLE_TEXT[troubleOf(e)] });
    }
    setBusy(false);
  };

  return (
    <section className="part">
      <h2 className="hand big-hand">Live prices</h2>
      <label>
        <span className="label">Worker address</span>
        <input className="field" type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="https://fly-bean.your-name.workers.dev" value={url} onChange={(e) => setUrl(e.target.value)} />
      </label>
      <label>
        <span className="label">Passcode</span>
        <input className="field" type="password" autoComplete="off" value={passcode} onChange={(e) => setPasscode(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && test()} />
      </label>
      <p className="muted small">Both stay on this device and are left out of backups.</p>
      <div className="actions">
        <button className="btn small sec" aria-disabled={busy} onClick={() => !busy && test()}>
          {busy ? 'Testing…' : 'Save and test'}
        </button>
        {live && (
          <button
            className="btn small ghost"
            onClick={() => {
              setLive(null);
              setUrl('');
              setPasscode('');
              setSays({ ok: true, text: 'Disconnected.' });
            }}
          >
            Disconnect
          </button>
        )}
      </div>
      {says && (
        <p className={says.ok ? 'fine-note small' : 'error small'} role="status">
          {says.text}
        </p>
      )}
      {live && status && (
        <p className="small num">
          {status.left} searches left to spend this month. Last scan: {status.lastScan ? fmtAge(status.lastScan) : 'none yet'}.
        </p>
      )}
    </section>
  );
}
