import { useState, useEffect, useMemo } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, ReferenceLine, Area, AreaChart } from "recharts";

// ─── Storage helpers (localStorage) ───
function saveConfig(name, config) {
  try {
    const all = JSON.parse(localStorage.getItem("simconfigs") || "[]");
    const existing = all.findIndex(c => c._name === name);
    const entry = { ...config, _savedAt: Date.now(), _name: name };
    if (existing >= 0) all[existing] = entry;
    else all.push(entry);
    localStorage.setItem("simconfigs", JSON.stringify(all));
    return true;
  } catch { return false; }
}
function loadAllConfigs() {
  try {
    return JSON.parse(localStorage.getItem("simconfigs") || "[]")
      .sort((a, b) => (b._savedAt || 0) - (a._savedAt || 0));
  } catch { return []; }
}
function deleteConfig(name) {
  try {
    const all = JSON.parse(localStorage.getItem("simconfigs") || "[]");
    localStorage.setItem("simconfigs", JSON.stringify(all.filter(c => c._name !== name)));
    return true;
  } catch { return false; }
}

// ─── Calculation engine ───
function computeSimulation(params) {
  const {
    apport, loyerMensuel, revaloLoyer, rendementEpargne,
    valeurBien, fraisNotairePct, tauxCredit, dureeCredit, revaloBien,
    chargesAnnuelles, assuranceEmprunteurPct, dureeComparaison,
    fraisAgencePct, residencePrincipale, imposition, fraisDiversRevente,
    loyerDemande, augmentationLoyerLoc, chargesLouees
  } = params;

  const montantEmprunte = valeurBien + valeurBien * fraisNotairePct - apport;
  const fraisNotaireMontant = valeurBien * fraisNotairePct;
  const tauxMensuel = tauxCredit / 12;
  const nbMensualites = dureeCredit * 12;
  const mensualiteCredit = montantEmprunte > 0
    ? (montantEmprunte * tauxMensuel) / (1 - Math.pow(1 + tauxMensuel, -nbMensualites))
    : 0;
  const mensualiteAssurance = (montantEmprunte * assuranceEmprunteurPct) / 12;
  const mensualiteTotale = mensualiteCredit + mensualiteAssurance;
  const effortEpargne = mensualiteTotale - loyerMensuel;

  const years = [];
  let capitalRestantDu = montantEmprunte;
  let capitalPlaceLoc = apport;
  let loyerCourant = loyerMensuel;
  let loyerCumule = 0;
  let coutCumuleAchat = fraisNotaireMontant;
  let capitalPlaceProprio = 0;
  let loyerLocCourant = loyerDemande;

  years.push({
    annee: 0, loyerMensuel: loyerCourant, loyerAnnuel: 0, loyerCumule: 0,
    capitalPlaceLoc: apport, patrimoineLocataire: apport,
    mensualiteCredit: 0, mensualiteAssurance: 0, mensualiteTotale: 0,
    partInterets: 0, partCapital: 0, capitalRestantDu: montantEmprunte,
    valeurBienAnnee: valeurBien, chargesAnnee: 0, coutCumuleAchat: fraisNotaireMontant,
    capitalPlaceProprio: 0,
    patrimoineProprietaire: valeurBien - montantEmprunte - fraisNotaireMontant,
    diffPatrimoine: (valeurBien - montantEmprunte - fraisNotaireMontant) - apport,
    reventeNet: valeurBien - valeurBien * fraisAgencePct - fraisDiversRevente,
  });

  for (let y = 1; y <= Math.max(dureeComparaison, 30); y++) {
    const valeurBienAnnee = valeurBien * Math.pow(1 + revaloBien, y);
    const chargesAnnee = chargesAnnuelles * Math.pow(1 + revaloBien, y - 1);
    loyerCourant = loyerMensuel * Math.pow(1 + revaloLoyer, y - 1);
    const loyerAnnuel = loyerCourant * 12;
    loyerCumule += loyerAnnuel;

    let partInteretsAnnee = 0, partCapitalAnnee = 0;
    let mensualiteCreditAnnee = 0, mensualiteAssuranceAnnee = 0, mensualiteTotaleAnnee = 0;

    if (y <= dureeCredit && capitalRestantDu > 0.01) {
      const interetsAnnee = capitalRestantDu * tauxCredit;
      const capitalRembourse = mensualiteCredit * 12 - interetsAnnee;
      partInteretsAnnee = interetsAnnee;
      partCapitalAnnee = capitalRembourse;
      capitalRestantDu = Math.max(0, capitalRestantDu - capitalRembourse);
      mensualiteCreditAnnee = mensualiteCredit;
      mensualiteAssuranceAnnee = mensualiteAssurance;
      mensualiteTotaleAnnee = mensualiteTotale;
      coutCumuleAchat += mensualiteTotale * 12 + chargesAnnee;
    } else {
      coutCumuleAchat += chargesAnnee;
    }

    const versementAnnuel = effortEpargne * 12;
    const interetsEpargneLoc = capitalPlaceLoc * rendementEpargne;
    capitalPlaceLoc = capitalPlaceLoc + versementAnnuel + interetsEpargneLoc;

    if (y > dureeCredit) {
      const interetsEpargneProprio = capitalPlaceProprio * rendementEpargne;
      capitalPlaceProprio = capitalPlaceProprio + mensualiteTotale * 12 + interetsEpargneProprio;
    }

    const patrimoineLocataire = capitalPlaceLoc;
    const patrimoineProprietaire = valeurBienAnnee - capitalRestantDu + capitalPlaceProprio;
    const diffPatrimoine = patrimoineProprietaire - patrimoineLocataire;

    const plusValue = valeurBienAnnee - valeurBien;
    const fraisAgence = valeurBienAnnee * fraisAgencePct;
    const impots = residencePrincipale ? 0 : plusValue * imposition;
    const reventeNet = valeurBienAnnee - fraisAgence - impots - fraisDiversRevente - capitalRestantDu;

    loyerLocCourant = loyerDemande * Math.pow(1 + augmentationLoyerLoc, Math.max(0, y - dureeCredit - 1));
    const revenuLoyerMois = y > dureeCredit ? loyerLocCourant : 0;
    const impotsChargesMois = y > dureeCredit ? (loyerLocCourant * imposition + chargesLouees / 12) : 0;
    const netLoyerMois = revenuLoyerMois - impotsChargesMois;

    years.push({
      annee: y, loyerMensuel: loyerCourant, loyerAnnuel, loyerCumule,
      capitalPlaceLoc, patrimoineLocataire,
      mensualiteCredit: mensualiteCreditAnnee, mensualiteAssurance: mensualiteAssuranceAnnee,
      mensualiteTotale: mensualiteTotaleAnnee,
      partInterets: partInteretsAnnee, partCapital: partCapitalAnnee,
      capitalRestantDu, valeurBienAnnee, chargesAnnee, coutCumuleAchat,
      capitalPlaceProprio, patrimoineProprietaire, diffPatrimoine, reventeNet,
      revenuLoyerMois, impotsChargesMois, netLoyerMois,
    });
  }

  let pointBascule = null;
  for (let i = 1; i < years.length && i <= dureeComparaison; i++) {
    if (years[i].diffPatrimoine >= 0) { pointBascule = i; break; }
  }

  const horizon = years[dureeComparaison] || years[years.length - 1];
  const totalInterets = years.slice(1, dureeCredit + 1).reduce((s, y) => s + y.partInterets, 0);

  return {
    years: years.slice(0, dureeComparaison + 1),
    montantEmprunte, fraisNotaireMontant, mensualiteCredit,
    mensualiteAssurance, mensualiteTotale, effortEpargne,
    horizon, pointBascule, totalInterets,
    verdict: horizon.diffPatrimoine >= 0 ? "ACHETER est plus avantageux" : "LOUER est plus avantageux",
  };
}

// ─── Helpers ───
const fmt = (v) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(v);
const fmtNum = (v) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(v);

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: "#181b24", border: "1px solid #2a2e3a", borderRadius: 8, padding: "10px 14px", fontSize: 13, boxShadow: "0 4px 20px rgba(0,0,0,0.3)" }}>
      <div style={{ fontWeight: 700, marginBottom: 6, color: "#e8eaf0" }}>Année {label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 2 }}>
          <div style={{ width: 10, height: 10, borderRadius: "50%", background: p.color, flexShrink: 0 }} />
          <span style={{ color: "#8b8fa4" }}>{p.name}:</span>
          <span style={{ fontWeight: 600, color: "#e8eaf0" }}>{fmt(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

function Input({ label, value, onChange, suffix, hint, type = "number", step, min, max }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#8b8fa4", marginBottom: 4, letterSpacing: "0.02em", textTransform: "uppercase" }}>{label}</label>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <input type={type} value={value} onChange={e => onChange(type === "number" ? parseFloat(e.target.value) || 0 : e.target.value)}
          step={step} min={min} max={max}
          style={{ flex: 1, padding: "8px 12px", border: "1px solid #2a2e3a", borderRadius: 6, background: "#1e222d", color: "#e8eaf0", fontSize: 15, fontWeight: 500, outline: "none", fontFamily: "'DM Mono', monospace", transition: "border-color 0.2s" }}
          onFocus={e => e.target.style.borderColor = "#6c63ff"}
          onBlur={e => e.target.style.borderColor = "#2a2e3a"}
        />
        {suffix && <span style={{ fontSize: 13, color: "#8b8fa4", fontWeight: 500, minWidth: 20 }}>{suffix}</span>}
      </div>
      {hint && <div style={{ fontSize: 11, color: "#5a5e70", marginTop: 3, fontStyle: "italic" }}>{hint}</div>}
    </div>
  );
}

function Toggle({ label, value, onChange }) {
  return (
    <div style={{ marginBottom: 14, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <label style={{ fontSize: 12, fontWeight: 600, color: "#8b8fa4", letterSpacing: "0.02em", textTransform: "uppercase" }}>{label}</label>
      <button onClick={() => onChange(!value)} style={{ width: 48, height: 26, borderRadius: 13, border: "none", cursor: "pointer", background: value ? "#6c63ff" : "#2a2e3a", position: "relative", transition: "background 0.2s" }}>
        <div style={{ width: 20, height: 20, borderRadius: "50%", background: "#fff", position: "absolute", top: 3, left: value ? 25 : 3, transition: "left 0.2s", boxShadow: "0 1px 3px rgba(0,0,0,0.2)" }} />
      </button>
    </div>
  );
}

function Section({ icon, title, children, color }) {
  const [open, setOpen] = useState(true);
  return (
    <div style={{ marginBottom: 16, background: "#181b24", borderRadius: 10, border: "1px solid #2a2e3a", overflow: "hidden" }}>
      <button onClick={() => setOpen(!open)} style={{ width: "100%", padding: "12px 16px", display: "flex", alignItems: "center", gap: 10, background: "none", border: "none", cursor: "pointer", borderBottom: open ? "1px solid #2a2e3a" : "none" }}>
        <span style={{ fontSize: 18 }}>{icon}</span>
        <span style={{ flex: 1, textAlign: "left", fontSize: 14, fontWeight: 700, color: color || "#e8eaf0", letterSpacing: "0.01em" }}>{title}</span>
        <span style={{ fontSize: 18, color: "#8b8fa4", transform: open ? "rotate(180deg)" : "rotate(0)", transition: "transform 0.2s" }}>▾</span>
      </button>
      {open && <div style={{ padding: "12px 16px" }}>{children}</div>}
    </div>
  );
}

function Stat({ label, value, color, small }) {
  return (
    <div style={{ background: "#181b24", borderRadius: 10, padding: small ? "10px 12px" : "14px 16px", border: "1px solid #2a2e3a", flex: 1, minWidth: small ? 130 : 180 }}>
      <div style={{ fontSize: 11, color: "#8b8fa4", textTransform: "uppercase", letterSpacing: "0.04em", fontWeight: 600, marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: small ? 16 : 22, fontWeight: 800, color: color || "#e8eaf0", fontFamily: "'DM Mono', monospace" }}>{value}</div>
    </div>
  );
}

// ─── Default params ───
const DEFAULT_PARAMS = {
  apport: 100000, loyerMensuel: 1000, revaloLoyer: 0.01, rendementEpargne: 0.03,
  valeurBien: 250000, fraisNotairePct: 0.08, tauxCredit: 0.034, dureeCredit: 15,
  revaloBien: 0.01, chargesAnnuelles: 2500, assuranceEmprunteurPct: 0.003,
  dureeComparaison: 5, fraisAgencePct: 0.05, residencePrincipale: true,
  imposition: 0.30, fraisDiversRevente: 1500, loyerDemande: 900,
  augmentationLoyerLoc: 0.01, chargesLouees: 2500,
};

// ─── Main App ───
export default function App() {
  const [params, setParams] = useState(DEFAULT_PARAMS);
  const [tab, setTab] = useState("synthese");
  const [configs, setConfigs] = useState([]);
  const [saveName, setSaveName] = useState("");
  const [notification, setNotification] = useState(null);

  const upd = (key) => (val) => setParams(p => ({ ...p, [key]: val }));

  useEffect(() => { setConfigs(loadAllConfigs()); }, []);

  const notify = (msg, type = "success") => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 2500);
  };

  const handleSave = () => {
    if (!saveName.trim()) return;
    saveConfig(saveName.trim(), params);
    notify(`"${saveName}" sauvegardé !`);
    setSaveName("");
    setConfigs(loadAllConfigs());
  };

  const handleLoad = (cfg) => {
    const { _savedAt, _name, ...rest } = cfg;
    setParams(p => ({ ...p, ...rest }));
    notify(`"${_name}" chargé !`);
  };

  const handleDelete = (cfg) => {
    deleteConfig(cfg._name);
    setConfigs(loadAllConfigs());
    notify(`"${cfg._name}" supprimé`);
  };

  const sim = useMemo(() => computeSimulation(params), [params]);

  const tabs = [
    { id: "synthese", label: "Synthèse", icon: "📊" },
    { id: "graphiques", label: "Graphiques", icon: "📈" },
    { id: "tableau", label: "Détails", icon: "📋" },
    { id: "revente", label: "Revente", icon: "🏷️" },
    { id: "configs", label: "Configs", icon: "💾" },
  ];

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Outfit:wght@300;400;500;600;700;800;900&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Outfit', sans-serif; background: #0f1117; color: #e8eaf0; }
        input[type="number"] { -moz-appearance: textfield; }
        input::-webkit-outer-spin-button, input::-webkit-inner-spin-button { -webkit-appearance: none; }
        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-track { background: #0f1117; }
        ::-webkit-scrollbar-thumb { background: #2a2e3a; border-radius: 3px; }
        @keyframes slideIn { from { opacity:0; transform:translateY(-10px); } to { opacity:1; transform:translateY(0); } }
      `}</style>
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "20px 16px", minHeight: "100vh" }}>
        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div style={{ fontSize: 11, letterSpacing: "0.15em", textTransform: "uppercase", color: "#6c63ff", fontWeight: 700, marginBottom: 6 }}>Simulateur financier</div>
          <h1 style={{ fontSize: "clamp(24px, 5vw, 38px)", fontWeight: 900, lineHeight: 1.1, background: "linear-gradient(135deg, #6c63ff, #00d4aa)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Acheter vs Louer</h1>
          <p style={{ color: "#8b8fa4", fontSize: 14, marginTop: 6 }}>Comparez les scénarios sur {params.dureeComparaison} ans</p>
        </div>

        {/* Notification */}
        {notification && (
          <div style={{ position: "fixed", top: 16, right: 16, padding: "10px 18px", borderRadius: 8, zIndex: 999, background: notification.type === "error" ? "#ff6b6b" : "#00d4aa", color: "#000", fontWeight: 700, fontSize: 13, animation: "slideIn 0.2s ease", boxShadow: "0 4px 20px rgba(0,0,0,0.3)" }}>{notification.msg}</div>
        )}

        {/* Verdict */}
        <div style={{ background: sim.horizon.diffPatrimoine >= 0 ? "linear-gradient(135deg, rgba(0,212,170,0.12), rgba(0,212,170,0.04))" : "linear-gradient(135deg, rgba(78,168,255,0.12), rgba(78,168,255,0.04))", border: `1px solid ${sim.horizon.diffPatrimoine >= 0 ? "rgba(0,212,170,0.3)" : "rgba(78,168,255,0.3)"}`, borderRadius: 12, padding: "16px 20px", marginBottom: 20, textAlign: "center" }}>
          <div style={{ fontSize: 20, fontWeight: 800, color: sim.horizon.diffPatrimoine >= 0 ? "#00d4aa" : "#4ea8ff" }}>{sim.verdict}</div>
          <div style={{ fontSize: 13, color: "#8b8fa4", marginTop: 4 }}>
            Différence de patrimoine : <strong style={{ color: sim.horizon.diffPatrimoine >= 0 ? "#00d4aa" : "#ff6b6b", fontFamily: "'DM Mono', monospace" }}>{fmt(sim.horizon.diffPatrimoine)}</strong>
            {sim.pointBascule && <span> · Point de bascule : <strong>année {sim.pointBascule}</strong></span>}
          </div>
        </div>

        <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
          {/* Left panel */}
          <div style={{ width: 320, flexShrink: 0 }}>
            <Section icon="💰" title="Épargne initiale" color="#ffb347">
              <Input label="Apport personnel" value={params.apport} onChange={upd("apport")} suffix="€" step={5000} />
            </Section>
            <Section icon="🏠" title="Scénario locataire" color="#4ea8ff">
              <Input label="Loyer mensuel CC" value={params.loyerMensuel} onChange={upd("loyerMensuel")} suffix="€" step={50} />
              <Input label="Revalorisation loyer/an" value={(params.revaloLoyer * 100).toFixed(1)} onChange={v => upd("revaloLoyer")(v / 100)} suffix="%" step={0.1} />
              <Input label="Rendement épargne net" value={(params.rendementEpargne * 100).toFixed(1)} onChange={v => upd("rendementEpargne")(v / 100)} suffix="%" step={0.1} hint="MSCI World depuis 2000 : ~6%" />
            </Section>
            <Section icon="🏡" title="Scénario propriétaire" color="#00d4aa">
              <Input label="Valeur du bien" value={params.valeurBien} onChange={upd("valeurBien")} suffix="€" step={10000} />
              <Input label="Frais de notaire" value={(params.fraisNotairePct * 100).toFixed(1)} onChange={v => upd("fraisNotairePct")(v / 100)} suffix="%" step={0.5} hint="7-8% ancien, 2-3% neuf" />
              <Input label="Taux crédit annuel" value={(params.tauxCredit * 100).toFixed(2)} onChange={v => upd("tauxCredit")(v / 100)} suffix="%" step={0.05} />
              <Input label="Durée du crédit" value={params.dureeCredit} onChange={upd("dureeCredit")} suffix="ans" step={1} min={1} max={30} />
              <Input label="Revalorisation bien/an" value={(params.revaloBien * 100).toFixed(1)} onChange={v => upd("revaloBien")(v / 100)} suffix="%" step={0.1} />
              <Input label="Charges annuelles" value={params.chargesAnnuelles} onChange={upd("chargesAnnuelles")} suffix="€" step={100} />
              <Input label="Assurance emprunteur" value={(params.assuranceEmprunteurPct * 100).toFixed(2)} onChange={v => upd("assuranceEmprunteurPct")(v / 100)} suffix="%" step={0.01} />
            </Section>
            <Section icon="📅" title="Horizon d'analyse" color="#6c63ff">
              <Input label="Durée de comparaison" value={params.dureeComparaison} onChange={upd("dureeComparaison")} suffix="ans" step={1} min={1} max={40} />
            </Section>
            <Section icon="🏷️" title="Revente" color="#ff6b6b">
              <Input label="Frais d'agence" value={(params.fraisAgencePct * 100).toFixed(1)} onChange={v => upd("fraisAgencePct")(v / 100)} suffix="%" step={0.5} />
              <Toggle label="Résidence principale" value={params.residencePrincipale} onChange={upd("residencePrincipale")} />
              {!params.residencePrincipale && <Input label="Imposition plus-value" value={(params.imposition * 100).toFixed(0)} onChange={v => upd("imposition")(v / 100)} suffix="%" step={1} />}
              <Input label="Frais divers revente" value={params.fraisDiversRevente} onChange={upd("fraisDiversRevente")} suffix="€" step={100} />
            </Section>
            <Section icon="🔑" title="Mise en location" color="#ffb347">
              <Input label="Loyer demandé" value={params.loyerDemande} onChange={upd("loyerDemande")} suffix="€/mois" step={50} />
              <Input label="Augmentation loyer/an" value={(params.augmentationLoyerLoc * 100).toFixed(1)} onChange={v => upd("augmentationLoyerLoc")(v / 100)} suffix="%" step={0.1} />
              <Input label="Charges annuelles louées" value={params.chargesLouees} onChange={upd("chargesLouees")} suffix="€" step={100} />
            </Section>
          </div>

          {/* Right panel */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", gap: 4, marginBottom: 16, background: "#181b24", borderRadius: 10, padding: 4, border: "1px solid #2a2e3a", overflowX: "auto" }}>
              {tabs.map(t => (
                <button key={t.id} onClick={() => setTab(t.id)} style={{ padding: "8px 14px", borderRadius: 8, border: "none", cursor: "pointer", background: tab === t.id ? "#6c63ff" : "transparent", color: tab === t.id ? "#fff" : "#8b8fa4", fontWeight: 600, fontSize: 13, fontFamily: "'Outfit', sans-serif", transition: "all 0.2s", whiteSpace: "nowrap", flex: 1 }}>
                  <span style={{ marginRight: 4 }}>{t.icon}</span>{t.label}
                </button>
              ))}
            </div>

            {tab === "synthese" && (
              <div style={{ animation: "slideIn 0.3s ease" }}>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
                  <Stat label="Patrimoine locataire" value={fmt(sim.horizon.patrimoineLocataire)} color="#4ea8ff" />
                  <Stat label="Patrimoine propriétaire" value={fmt(sim.horizon.patrimoineProprietaire)} color="#00d4aa" />
                </div>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
                  <Stat label="Mensualité crédit" value={fmt(sim.mensualiteTotale)} small />
                  <Stat label="Effort épargne locataire" value={fmt(sim.effortEpargne)} small />
                  <Stat label="Montant emprunté" value={fmt(sim.montantEmprunte)} small />
                </div>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 20 }}>
                  <Stat label="Total intérêts payés" value={fmt(sim.totalInterets)} color="#ff6b6b" small />
                  <Stat label="Total loyers versés" value={fmt(sim.horizon.loyerCumule)} color="#ffb347" small />
                  <Stat label="Valeur du bien" value={fmt(sim.horizon.valeurBienAnnee)} color="#00d4aa" small />
                </div>
                <div style={{ background: "#181b24", borderRadius: 10, border: "1px solid #2a2e3a", padding: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#8b8fa4", marginBottom: 12, textTransform: "uppercase", letterSpacing: "0.04em" }}>Évolution du patrimoine</div>
                  <ResponsiveContainer width="100%" height={260}>
                    <AreaChart data={sim.years}>
                      <defs>
                        <linearGradient id="gradLoc" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4ea8ff" stopOpacity={0.3} /><stop offset="100%" stopColor="#4ea8ff" stopOpacity={0} /></linearGradient>
                        <linearGradient id="gradPro" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#00d4aa" stopOpacity={0.3} /><stop offset="100%" stopColor="#00d4aa" stopOpacity={0} /></linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#2a2e3a" />
                      <XAxis dataKey="annee" tick={{ fill: "#8b8fa4", fontSize: 11 }} />
                      <YAxis tick={{ fill: "#8b8fa4", fontSize: 11 }} tickFormatter={v => `${Math.round(v / 1000)}k`} />
                      <Tooltip content={<CustomTooltip />} />
                      <Area type="monotone" dataKey="patrimoineLocataire" name="Locataire" stroke="#4ea8ff" fill="url(#gradLoc)" strokeWidth={2} />
                      <Area type="monotone" dataKey="patrimoineProprietaire" name="Propriétaire" stroke="#00d4aa" fill="url(#gradPro)" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {tab === "graphiques" && (
              <div style={{ animation: "slideIn 0.3s ease" }}>
                <div style={{ background: "#181b24", borderRadius: 10, border: "1px solid #2a2e3a", padding: 16, marginBottom: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#8b8fa4", marginBottom: 12, textTransform: "uppercase", letterSpacing: "0.04em" }}>Différence de patrimoine (Proprio - Loc)</div>
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={sim.years.slice(1)}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#2a2e3a" />
                      <XAxis dataKey="annee" tick={{ fill: "#8b8fa4", fontSize: 11 }} />
                      <YAxis tick={{ fill: "#8b8fa4", fontSize: 11 }} tickFormatter={v => `${Math.round(v / 1000)}k`} />
                      <Tooltip content={<CustomTooltip />} />
                      <ReferenceLine y={0} stroke="#5a5e70" strokeDasharray="3 3" />
                      <Bar dataKey="diffPatrimoine" name="Différence" fill="#6c63ff" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div style={{ background: "#181b24", borderRadius: 10, border: "1px solid #2a2e3a", padding: 16, marginBottom: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#8b8fa4", marginBottom: 12, textTransform: "uppercase", letterSpacing: "0.04em" }}>Capital restant dû vs Valeur du bien</div>
                  <ResponsiveContainer width="100%" height={250}>
                    <LineChart data={sim.years}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#2a2e3a" />
                      <XAxis dataKey="annee" tick={{ fill: "#8b8fa4", fontSize: 11 }} />
                      <YAxis tick={{ fill: "#8b8fa4", fontSize: 11 }} tickFormatter={v => `${Math.round(v / 1000)}k`} />
                      <Tooltip content={<CustomTooltip />} />
                      <Line type="monotone" dataKey="valeurBienAnnee" name="Valeur du bien" stroke="#00d4aa" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="capitalRestantDu" name="Capital restant dû" stroke="#ff6b6b" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="capitalPlaceLoc" name="Épargne locataire" stroke="#4ea8ff" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div style={{ background: "#181b24", borderRadius: 10, border: "1px solid #2a2e3a", padding: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#8b8fa4", marginBottom: 12, textTransform: "uppercase", letterSpacing: "0.04em" }}>Coûts cumulés</div>
                  <ResponsiveContainer width="100%" height={250}>
                    <LineChart data={sim.years.slice(1)}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#2a2e3a" />
                      <XAxis dataKey="annee" tick={{ fill: "#8b8fa4", fontSize: 11 }} />
                      <YAxis tick={{ fill: "#8b8fa4", fontSize: 11 }} tickFormatter={v => `${Math.round(v / 1000)}k`} />
                      <Tooltip content={<CustomTooltip />} />
                      <Line type="monotone" dataKey="loyerCumule" name="Loyers cumulés" stroke="#4ea8ff" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="coutCumuleAchat" name="Coûts achat cumulés" stroke="#00d4aa" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {tab === "tableau" && (
              <div style={{ animation: "slideIn 0.3s ease", overflowX: "auto", background: "#181b24", borderRadius: 10, border: "1px solid #2a2e3a" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, fontFamily: "'DM Mono', monospace" }}>
                  <thead>
                    <tr style={{ borderBottom: "2px solid #2a2e3a" }}>
                      {["An.", "Loyer/m", "Patri. Loc.", "Mensualité", "Cap. restant", "Val. bien", "Patri. Pro.", "Δ Patri."].map((h, i) => (
                        <th key={i} style={{ padding: "10px 8px", textAlign: "right", color: "#8b8fa4", fontWeight: 700, fontSize: 10, textTransform: "uppercase", letterSpacing: "0.04em", whiteSpace: "nowrap" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {sim.years.map((y, i) => (
                      <tr key={i} style={{ borderBottom: "1px solid #2a2e3a", background: i % 2 === 0 ? "transparent" : "rgba(255,255,255,0.015)" }}>
                        <td style={{ padding: "8px", textAlign: "center", fontWeight: 700, color: "#6c63ff" }}>{y.annee}</td>
                        <td style={{ padding: "8px", textAlign: "right" }}>{fmtNum(y.loyerMensuel)}</td>
                        <td style={{ padding: "8px", textAlign: "right", color: "#4ea8ff" }}>{fmtNum(y.patrimoineLocataire)}</td>
                        <td style={{ padding: "8px", textAlign: "right" }}>{fmtNum(y.mensualiteTotale)}</td>
                        <td style={{ padding: "8px", textAlign: "right", color: "#ff6b6b" }}>{fmtNum(y.capitalRestantDu)}</td>
                        <td style={{ padding: "8px", textAlign: "right" }}>{fmtNum(y.valeurBienAnnee)}</td>
                        <td style={{ padding: "8px", textAlign: "right", color: "#00d4aa" }}>{fmtNum(y.patrimoineProprietaire)}</td>
                        <td style={{ padding: "8px", textAlign: "right", fontWeight: 700, color: y.diffPatrimoine >= 0 ? "#00d4aa" : "#ff6b6b" }}>{y.diffPatrimoine >= 0 ? "+" : ""}{fmtNum(y.diffPatrimoine)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === "revente" && (
              <div style={{ animation: "slideIn 0.3s ease" }}>
                <div style={{ background: "#181b24", borderRadius: 10, border: "1px solid #2a2e3a", padding: 16, marginBottom: 16 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>Si vous revendez à l'année {params.dureeComparaison}</div>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <Stat label="Valeur du bien" value={fmt(sim.horizon.valeurBienAnnee)} color="#00d4aa" small />
                    <Stat label="Plus-value" value={fmt(sim.horizon.valeurBienAnnee - params.valeurBien)} small />
                    <Stat label="Vous récupérez" value={fmt(sim.horizon.reventeNet)} color="#6c63ff" />
                  </div>
                </div>
                <div style={{ background: "#181b24", borderRadius: 10, border: "1px solid #2a2e3a", padding: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#8b8fa4", marginBottom: 12, textTransform: "uppercase", letterSpacing: "0.04em" }}>Valeur nette de revente par année</div>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={sim.years.slice(1)}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#2a2e3a" />
                      <XAxis dataKey="annee" tick={{ fill: "#8b8fa4", fontSize: 11 }} />
                      <YAxis tick={{ fill: "#8b8fa4", fontSize: 11 }} tickFormatter={v => `${Math.round(v / 1000)}k`} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="reventeNet" name="Revente nette" fill="#6c63ff" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {tab === "configs" && (
              <div style={{ animation: "slideIn 0.3s ease" }}>
                <div style={{ background: "#181b24", borderRadius: 10, border: "1px solid #2a2e3a", padding: 16, marginBottom: 16 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>💾 Sauvegarder la configuration actuelle</div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input type="text" placeholder="Nom (ex: Appart Lyon 3e)" value={saveName} onChange={e => setSaveName(e.target.value)} onKeyDown={e => e.key === "Enter" && handleSave()}
                      style={{ flex: 1, padding: "10px 14px", border: "1px solid #2a2e3a", borderRadius: 8, background: "#1e222d", color: "#e8eaf0", fontSize: 14, fontFamily: "'Outfit', sans-serif", outline: "none" }} />
                    <button onClick={handleSave} style={{ padding: "10px 20px", borderRadius: 8, border: "none", cursor: "pointer", background: "#6c63ff", color: "#fff", fontWeight: 700, fontSize: 14, fontFamily: "'Outfit', sans-serif" }}>Sauvegarder</button>
                  </div>
                </div>
                <div style={{ background: "#181b24", borderRadius: 10, border: "1px solid #2a2e3a", padding: 16 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>📂 Configurations sauvegardées</div>
                  {configs.length === 0 ? (
                    <div style={{ textAlign: "center", padding: 30, color: "#5a5e70" }}>
                      <div style={{ fontSize: 32, marginBottom: 8 }}>📭</div>
                      <div>Aucune configuration sauvegardée</div>
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {configs.map((cfg, i) => (
                        <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", background: "#1e222d", borderRadius: 8, border: "1px solid #2a2e3a" }}>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 700, fontSize: 14 }}>{cfg._name}</div>
                            <div style={{ fontSize: 11, color: "#5a5e70", marginTop: 2 }}>Bien : {fmt(cfg.valeurBien || 0)} · Loyer : {fmt(cfg.loyerMensuel || 0)}/m · {cfg.dureeComparaison || 0} ans</div>
                          </div>
                          <button onClick={() => handleLoad(cfg)} style={{ padding: "6px 14px", borderRadius: 6, border: "1px solid #6c63ff", background: "transparent", color: "#6c63ff", fontWeight: 600, fontSize: 12, cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}>Charger</button>
                          <button onClick={() => handleDelete(cfg)} style={{ padding: "6px 10px", borderRadius: 6, border: "1px solid #2a2e3a", background: "transparent", color: "#ff6b6b", fontWeight: 600, fontSize: 12, cursor: "pointer", fontFamily: "'Outfit', sans-serif" }}>✕</button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <div style={{ textAlign: "center", marginTop: 30, padding: "16px 0", borderTop: "1px solid #2a2e3a", color: "#5a5e70", fontSize: 11 }}>
          Simulateur Acheter vs Louer · Les résultats sont indicatifs et ne constituent pas un conseil financier
        </div>
      </div>
    </>
  );
}
