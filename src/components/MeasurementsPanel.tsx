import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Plus, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/toast';
import { errMsg, fmtDate, fmtShort, num } from '../lib/utils';
import { Empty, Field, Modal, PageLoader, Spinner } from './ui';

interface M {
  id: string; measured_on: string; weight_kg: number | null; height_cm: number | null; body_fat_pct: number | null;
  waist_cm: number | null; chest_cm: number | null; hip_cm: number | null; arm_cm: number | null; thigh_cm: number | null; notes: string | null;
}
const tip = { backgroundColor: '#202020', border: '1px solid #333', borderRadius: 12, color: '#fff', fontSize: 12 };
const FIELDS: [keyof M, string, string][] = [
  ['weight_kg', 'Peso (kg)', '82,5'], ['height_cm', 'Altura (cm)', '178'], ['body_fat_pct', 'Gordura (%)', '15'],
  ['waist_cm', 'Cintura (cm)', ''], ['chest_cm', 'Peito (cm)', ''], ['hip_cm', 'Quadril (cm)', ''], ['arm_cm', 'Braço (cm)', ''], ['thigh_cm', 'Coxa (cm)', ''],
];

/** Medidas do aluno. Administrador adiciona/exclui; aluno só visualiza (readOnly). */
export default function MeasurementsPanel({ studentId, readOnly }: { studentId: string; readOnly?: boolean }) {
  const toast = useToast();
  const [rows, setRows] = useState<M[] | null>(null);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('measurements').select('*').eq('student_id', studentId).order('measured_on', { ascending: false }).order('created_at', { ascending: false });
    if (error) toast.error(errMsg(error));
    setRows((data ?? []) as M[]);
  }, [studentId]);
  useEffect(() => { load(); }, [load]);

  const series = useMemo(
    () => [...(rows ?? [])].filter((r) => r.weight_kg !== null).reverse().map((r) => ({ data: fmtShort(r.measured_on), peso: Number(r.weight_kg) })),
    [rows],
  );

  async function remove(r: M) {
    if (!window.confirm(`Excluir a medição de ${fmtDate(r.measured_on)}?`)) return;
    const { error } = await supabase.from('measurements').delete().eq('id', r.id);
    if (error) return toast.error(errMsg(error));
    toast.success('Medição excluída.');
    load();
  }

  if (!rows) return <PageLoader />;
  const last = rows[0];
  const imc = last?.weight_kg && last?.height_cm ? Number(last.weight_kg) / Math.pow(Number(last.height_cm) / 100, 2) : null;
  const prevW = rows.find((r, i) => i > 0 && r.weight_kg !== null)?.weight_kg;
  const diff = last?.weight_kg && prevW ? Number(last.weight_kg) - Number(prevW) : null;

  return (
    <div className="space-y-4">
      {!readOnly && (
        <div className="flex justify-end"><button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Nova medição</button></div>
      )}

      {rows.length === 0 ? (
        <Empty text={readOnly ? 'Seu treinador ainda não registrou suas medidas.' : 'Nenhuma medição registrada. Clique em “Nova medição”.'} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="card !p-3"><p className="text-xs text-muted">Peso atual</p><p className="text-xl font-extrabold">{last.weight_kg ?? '—'}{last.weight_kg ? ' kg' : ''}</p>{diff !== null && <p className={`text-xs ${diff > 0 ? 'text-amber-300' : 'text-emerald-400'}`}>{diff > 0 ? '+' : ''}{diff.toFixed(1)} kg desde a anterior</p>}</div>
            <div className="card !p-3"><p className="text-xs text-muted">Altura</p><p className="text-xl font-extrabold">{last.height_cm ?? '—'}{last.height_cm ? ' cm' : ''}</p></div>
            <div className="card !p-3"><p className="text-xs text-muted">IMC</p><p className="text-xl font-extrabold">{imc ? imc.toFixed(1) : '—'}</p></div>
            <div className="card !p-3"><p className="text-xs text-muted">Gordura</p><p className="text-xl font-extrabold">{last.body_fat_pct ?? '—'}{last.body_fat_pct ? '%' : ''}</p></div>
          </div>

          {series.length > 1 && (
            <div className="card">
              <h4 className="mb-2 font-bold">Evolução do peso</h4>
              <div className="h-48">
                <ResponsiveContainer>
                  <LineChart data={series}>
                    <CartesianGrid stroke="#2a2a2a" />
                    <XAxis dataKey="data" stroke="#A0A0A0" fontSize={11} />
                    <YAxis stroke="#A0A0A0" fontSize={11} width={40} domain={['dataMin - 2', 'dataMax + 2']} />
                    <Tooltip contentStyle={tip} formatter={(v: any) => [`${v} kg`, 'Peso']} />
                    <Line type="monotone" dataKey="peso" stroke="#C81925" strokeWidth={3} dot={{ r: 4, fill: '#C81925' }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="card overflow-x-auto !p-0">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-muted">
                <tr>
                  <th className="p-3">Data</th><th>Peso</th><th>Altura</th><th>Gord.</th><th>Cint.</th><th>Peito</th><th>Quad.</th><th>Braço</th><th>Coxa</th>{!readOnly && <th />}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap p-3">{fmtDate(r.measured_on)}{r.notes && <span className="block text-[11px] text-muted">{r.notes}</span>}</td>
                    <td>{r.weight_kg ?? '—'}</td><td>{r.height_cm ?? '—'}</td><td>{r.body_fat_pct ?? '—'}</td><td>{r.waist_cm ?? '—'}</td>
                    <td>{r.chest_cm ?? '—'}</td><td>{r.hip_cm ?? '—'}</td><td>{r.arm_cm ?? '—'}</td><td>{r.thigh_cm ?? '—'}</td>
                    {!readOnly && <td className="pr-3"><button className="text-red-400" onClick={() => remove(r)} aria-label="Excluir"><Trash2 size={16} /></button></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {!readOnly && (
        <Modal open={open} onClose={() => setOpen(false)} title="Nova medição" wide>
          {open && <MeasureForm studentId={studentId} latestDate={last?.measured_on} onDone={() => { setOpen(false); load(); }} onCancel={() => setOpen(false)} />}
        </Modal>
      )}
    </div>
  );
}

function MeasureForm({ studentId, latestDate, onDone, onCancel }: { studentId: string; latestDate?: string; onDone: () => void; onCancel: () => void }) {
  const toast = useToast();
  const [date, setDate] = useState(new Date().toLocaleDateString('sv-SE'));
  const [vals, setVals] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const payload: Record<string, number | string | null> = { student_id: studentId, measured_on: date, notes: notes.trim() || null };
    let any = false;
    for (const [k, label] of FIELDS) {
      const n = num(vals[k as string] ?? '');
      if (n === null) { payload[k as string] = null; continue; }
      if (Number.isNaN(n) || n <= 0) return toast.error(`${label}: valor inválido.`);
      payload[k as string] = n;
      any = true;
    }
    if (!date) return toast.error('Informe a data.');
    if (!any) return toast.error('Preencha ao menos uma medida.');
    if ((payload.weight_kg as number | null) !== null && (payload.weight_kg as number) >= 500) return toast.error('Peso inválido.');
    if ((payload.height_cm as number | null) !== null && ((payload.height_cm as number) < 50 || (payload.height_cm as number) >= 260)) return toast.error('Altura em centímetros (ex.: 178).');
    setSaving(true);
    try {
      const { error } = await supabase.from('measurements').insert(payload);
      if (error) throw error;
      // mantém peso/altura do cadastro do aluno atualizados quando a medição é a mais recente
      if (!latestDate || date >= latestDate) {
        const upd: Record<string, number> = {};
        if (payload.weight_kg) upd.weight_kg = payload.weight_kg as number;
        if (payload.height_cm) upd.height_cm = payload.height_cm as number;
        if (Object.keys(upd).length) await supabase.from('students').update(upd).eq('id', studentId);
      }
      toast.success('Medição registrada.');
      onDone();
    } catch (x) { toast.error(errMsg(x)); } finally { setSaving(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Data da medição"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {FIELDS.map(([k, label, ph]) => (
          <Field key={k as string} label={label}>
            <input className="input" inputMode="decimal" placeholder={ph} value={vals[k as string] ?? ''} onChange={(e) => setVals({ ...vals, [k as string]: e.target.value })} />
          </Field>
        ))}
      </div>
      <Field label="Observações"><textarea className="input min-h-[70px]" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancelar</button>
        <button className="btn btn-primary" disabled={saving}>{saving && <Spinner />} Salvar medição</button>
      </div>
    </form>
  );
}
