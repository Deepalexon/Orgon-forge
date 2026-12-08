import { NextRequest, NextResponse } from 'next/server';
import { broadcastSigned, errorMessage, waitForTxInfo } from '@/lib/orgonServer';

/**
 * Транслирует в сеть транзакцию, подписанную в OrgonLink
 * (переводы токенов, вызовы send-функций контракта).
 *
 * Тело: { signedTransaction, waitForResult?: boolean }
 * Ответ: { success, transactionId, transactionUrl, status?: 'SUCCESS' | 'FAILED' | 'PENDING', reason? }
 */
export async function POST(request: NextRequest) {
  try {
    const { signedTransaction, waitForResult = true } = await request.json();
    const { txid, transactionUrl } = await broadcastSigned(signedTransaction);

    if (!waitForResult) {
      return NextResponse.json({ success: true, transactionId: txid, transactionUrl, status: 'PENDING' });
    }

    const info = await waitForTxInfo(txid, 45_000);
    if (!info) {
      return NextResponse.json({ success: true, transactionId: txid, transactionUrl, status: 'PENDING' });
    }

    // Для вызовов контрактов результат — в receipt.result; для переводов ORGON/ORC-10 receipt может отсутствовать
    const receiptResult: string | undefined = info.receipt?.result;
    const failed = info.result === 'FAILED' || (receiptResult && receiptResult !== 'SUCCESS');
    if (failed) {
      let reason = receiptResult || info.resMessage || 'FAILED';
      if (info.resMessage && /^[0-9a-fA-F]+$/.test(info.resMessage)) {
        reason = Buffer.from(info.resMessage, 'hex').toString('utf8');
      }
      return NextResponse.json({
        success: false,
        transactionId: txid,
        transactionUrl,
        status: 'FAILED',
        reason,
        error: `Транзакция не выполнена: ${reason}`,
      });
    }

    return NextResponse.json({ success: true, transactionId: txid, transactionUrl, status: 'SUCCESS' });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Не удалось отправить транзакцию', details: errorMessage(error) },
      { status: 400 }
    );
  }
}
