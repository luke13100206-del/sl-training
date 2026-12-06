import { FormEvent, useState } from 'react';
import { Modal, Field, Spinner } from './ui';
import { adminApi } from '../lib/api';
import { useToast } from '../lib/toast';
import { errMsg } from '../lib/utils';

export default function ResetPasswordModal({ userId, name, onClose }: { userId: string | null; name: string; onClose: () => void }) {
  const toast = useToast();
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pw.length < 8) return toast.error('A senha deve ter ao menos 8 caracteres.');
    setBusy(true);
    try {
      await adminApi('reset_password', { user_id: userId, password: pw });
      toast.success('Senha redefinida.');
      setPw('');
      onClose();
    } catch (x) {
      toast.error(errMsg(x));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={Boolean(userId)} onClose={onClose} title={`Redefinir senha — ${name}`}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nova senha (mín. 8 caracteres)">
          <input className="input" type="text" autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} />
        </Field>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={busy}>{busy && <Spinner />} Redefinir</button>
        </div>
      </form>
    </Modal>
  );
}
