import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  FULL_HOST,
  NETWORK,
  broadcastSigned,
  errorMessage,
  getTxContractType,
  getTxOwner,
  waitForTxInfo,
} from '@/lib/orgonServer';

function hexToUtf8(value: unknown): string {
  if (typeof value !== 'string') return '';
  if (/^([0-9a-fA-F]{2})+$/.test(value)) return Buffer.from(value, 'hex').toString('utf8');
  return value;
}

/** ID выпущенного ORC-10: из info транзакции, иначе через getassetissuebyaccount. */
async function resolveAssetId(txid: string, owner: string, abbr: string): Promise<string | null> {
  const info = await waitForTxInfo(txid, 90_000);
  const fromInfo = info?.assetIssueID ?? info?.receipt?.assetIssueID;
  if (fromInfo) return String(fromInfo);

  try {
    const res = await fetch(`${FULL_HOST}/wallet/getassetissuebyaccount`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address: owner, visible: true }),
    });
    if (res.ok) {
      const data = await res.json();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const assets: any[] = data?.assetIssue ?? [];
      const match = assets.find((a) => hexToUtf8(a.abbr) === abbr || a.abbr === abbr) ?? assets[0];
      if (match?.id) return String(match.id);
    }
  } catch (e) {
    console.warn('getassetissuebyaccount:', errorMessage(e));
  }
  return null;
}

/**
 * Шаг 2 выпуска ORC-10: принимает транзакцию, подписанную в OrgonLink,
 * транслирует её, определяет ID токена и сохраняет его в БД.
 *
 * Тело: { signedTransaction }
 */
export async function POST(request: NextRequest) {
  try {
    const { signedTransaction } = await request.json();

    if (getTxContractType(signedTransaction) !== 'AssetIssueContract') {
      return NextResponse.json({ error: 'Ожидалась подписанная транзакция AssetIssueContract' }, { status: 400 });
    }
    const issuer = getTxOwner(signedTransaction);
    if (!issuer) {
      return NextResponse.json({ error: 'В транзакции не указан адрес владельца' }, { status: 400 });
    }

    // Параметры токена берём из самой транзакции — это то, что реально ушло в сеть
    const value = signedTransaction.raw_data.contract[0].parameter.value;
    const name = hexToUtf8(value.name);
    const symbol = hexToUtf8(value.abbr);
    const url = hexToUtf8(value.url);
    const decimals = Number(value.precision ?? 0);
    const totalSupply = String(value.total_supply ?? '0');

    const { txid, transactionUrl } = await broadcastSigned(signedTransaction);
    const assetIssueID = await resolveAssetId(txid, issuer, symbol);

    let savedToken = null;
    try {
      savedToken = await prisma.token.create({
        data: {
          tokenId: assetIssueID,
          name,
          symbol,
          type: 'orc10',
          decimals,
          totalSupply,
          issuer,
          url: url || undefined,
          deployedTx: txid,
          isDeployed: true,
          network: NETWORK,
        },
      });
    } catch (dbError) {
      // Токен уже выпущен в сети — не роняем ответ
      console.error('Ошибка при сохранении ORC-10 в БД:', dbError);
    }

    return NextResponse.json({
      success: true,
      deployment: {
        contractAddress: assetIssueID || txid,
        tokenId: assetIssueID,
        transactionHash: txid,
        transactionUrl,
        network: NETWORK,
        deployer: issuer,
        timestamp: new Date().toISOString(),
      },
      token: {
        id: savedToken?.id || 'unknown',
        name,
        symbol,
        type: 'orc10',
        decimals,
        isDeployed: true,
        deployedTx: txid,
        tokenId: assetIssueID,
        totalSupply,
        issuer,
        url,
      },
      message: assetIssueID
        ? 'ORC-10 токен успешно выпущен!'
        : 'Транзакция отправлена, ID токена появится после подтверждения',
    });
  } catch (error) {
    console.error('Ошибка выпуска ORC-10:', error);
    return NextResponse.json(
      { error: 'Ошибка при выпуске токена', details: errorMessage(error) },
      { status: 500 }
    );
  }
}
