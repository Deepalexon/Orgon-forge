import { NextRequest, NextResponse } from 'next/server';
import { errorMessage, getOrgonWeb, isValidAddress, withSigningWindow } from '@/lib/orgonServer';

/**
 * Шаг 1 выпуска ORC-10: собирает неподписанную транзакцию AssetIssueContract
 * от имени адреса из OrgonLink.
 *
 * Тело: { issuer, name, abbreviation, url, totalSupply, precision }
 * Ответ: { transaction } — подписать в OrgonLink и отправить в POST /api/deploy-orc10.
 */
export async function POST(request: NextRequest) {
  try {
    const { issuer, name, abbreviation, url, totalSupply, precision } = await request.json();

    if (!isValidAddress(issuer)) {
      return NextResponse.json({ error: 'Подключите OrgonLink: не задан адрес эмитента' }, { status: 400 });
    }
    if (!name || !abbreviation || !url || totalSupply === undefined || precision === undefined) {
      return NextResponse.json(
        { error: 'Отсутствуют обязательные параметры: name, abbreviation, url, totalSupply, precision' },
        { status: 400 }
      );
    }

    const supply = Number(totalSupply);
    const prec = Number(precision);
    if (!Number.isInteger(prec) || prec < 0 || prec > 6) {
      return NextResponse.json({ error: 'precision должен быть целым числом от 0 до 6' }, { status: 400 });
    }
    if (!Number.isFinite(supply) || supply <= 0) {
      return NextResponse.json({ error: 'totalSupply должен быть положительным числом' }, { status: 400 });
    }
    const adjustedTotalSupply = supply * Math.pow(10, prec);
    if (!Number.isSafeInteger(adjustedTotalSupply)) {
      return NextResponse.json(
        { error: 'Слишком большая эмиссия: totalSupply × 10^precision превышает допустимое значение' },
        { status: 400 }
      );
    }

    // Начало продаж — после окна подписи в OrgonLink, иначе нода отклонит транзакцию
    const saleStart = Date.now() + 15 * 60 * 1000;
    const saleEnd = Date.now() + 10 * 365 * 24 * 60 * 60 * 1000;

    const orgonWeb = getOrgonWeb(issuer);
    const unsigned = await orgonWeb.transactionBuilder.createAsset(
      {
        name,
        abbreviation,
        url,
        totalSupply: adjustedTotalSupply,
        saleStart,
        saleEnd,
        freeBandwidth: 0,
        freeBandwidthLimit: 0,
        frozenAmount: 0,
        frozenDuration: 0,
        precision: prec,
      },
      issuer
    );
    const transaction = await withSigningWindow(unsigned);

    return NextResponse.json({ success: true, transaction });
  } catch (error) {
    console.error('Ошибка подготовки ORC-10:', error);
    return NextResponse.json(
      { error: 'Не удалось подготовить выпуск ORC-10', details: errorMessage(error) },
      { status: 500 }
    );
  }
}
