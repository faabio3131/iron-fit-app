import React, { useRef, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { api } from '../services/api';
import { colors } from '../theme/colors';

type Review = { targetPlanCode: string; amountDueNowMinor: number; renewalMinor: number;
  interval: string; renewalAt: string | null; termsHash: string };
const currency = (n: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n / 100);

const requestMessages = new Map<string, string>([
  ['awaiting_authorization', 'Solicitação registrada. A nova recorrência aguarda autorização.'],
  ['awaiting_difference', 'Aguardando o pagamento da diferença.'],
  ['renewal_scheduled', 'A próxima renovação está agendada no plano escolhido.'],
  ['awaiting_renewal', 'Aguardando confirmação do pagamento da renovação.'],
  ['awaiting_late_settlement','Conferindo a baixa da diferença.'],
  ['reconciliation_required','Troca em conciliação financeira.'],
  ['completed', 'Troca de plano concluída.'],
  ['expired', 'A solicitação venceu. Consulte as condições do novo ciclo.'],
]);

export function IronPlanChange({ planCode, interval, onCommercialStateChanged }: { planCode: string; interval: string; onCommercialStateChanged?: () => Promise<void> | void }) {
  const [review,setReview] = useState<Review | null>(null);
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const [requested,setRequested] = useState(false);
  const pending = useRef(false);

  async function submit() {
    if (pending.current || requested) return;
    pending.current = true;
    setBusy(true);
    setMessage('');
    try {
      const result = await api('/commercial/billing/plan-change', undefined, { method: 'POST',
        body: JSON.stringify({ targetPlanCode: planCode, ...(review?.renewalAt ? { termsHash: review.termsHash } : {}) }) });
      if (result?.targetPlanCode !== planCode || result.interval !== interval ||
          !Number.isSafeInteger(result.amountDueNowMinor) || result.amountDueNowMinor < 0 ||
          !Number.isSafeInteger(result.renewalMinor) || result.renewalMinor <= 0 ||
          typeof result.termsHash !== 'string' || !/^[0-9a-f]{64}$/.test(result.termsHash) ||
          (result.renewalAt !== null && !Number.isFinite(Date.parse(result.renewalAt)))) throw Error();
      if (review?.renewalAt) {
        const receipt = requestMessages.get(result.status);
        if (!receipt || result.termsHash !== review.termsHash) throw Error();
        setRequested(true);
        setMessage(receipt);
        if (onCommercialStateChanged) void Promise.resolve().then(onCommercialStateChanged).catch(() => setMessage(receipt + " Atualize o painel para consultar o estado."));
      } else setReview(result);
    } catch {
      setReview(null);
      setMessage('Não foi possível confirmar as condições. Consulte novamente.');
    } finally { pending.current = false; setBusy(false); }
  }

  return <View>
    {review && <Text style={{color:colors.text}}>{review.amountDueNowMinor > 0 ?
      'Diferença de ' + currency(review.amountDueNowMinor) + '. O novo plano começa após o pagamento.' :
      'O plano atual continua até a renovação.'} Próxima cobrança {currency(review.renewalMinor)} · {interval === 'monthly' ? 'mensal' : 'anual'}.
      {' '}{review.renewalAt ? 'Vencimento em ' + new Date(review.renewalAt).toLocaleDateString('pt-BR',{timeZone:'UTC'}) + '.' : 'Aguardando confirmação do vencimento.'}</Text>}
    {message ? <Text accessibilityLiveRegion="polite" style={{color:colors.text}}>{message}</Text> : null}
    {!requested && <TouchableOpacity accessibilityRole="button" disabled={busy}
      onPress={() => void submit()} style={{paddingVertical:12}}>
      <Text style={{color:colors.text}}>{busy ? 'Consultando…' : review && !review.renewalAt ? 'Consultar novamente' : review ? 'Solicitar troca de plano' : 'Ver condições da troca'}</Text>
    </TouchableOpacity>}
  </View>;
}
