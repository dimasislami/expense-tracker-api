import ExcelJS from 'exceljs';
import prisma from '../../config/database.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { MESSAGES } from '../../constants/messages.js';
import { ApiError } from '../../utils/apiError.js';
import { formatDate } from '../../utils/date.js';

function getCurrentJakartaPeriod() {
  const currentWib = formatDate(); // "YYYY-MM-DD HH:mm:ss"
  const [yearStr, monthStr] = currentWib.split('-');
  return {
    month: Number(monthStr),
    year: Number(yearStr),
  };
}

function resolvePeriodAndRange(query = {}) {
  const defaultPeriod = getCurrentJakartaPeriod();
  const month = query.month !== undefined ? Number(query.month) : defaultPeriod.month;
  const year = query.year !== undefined ? Number(query.year) : defaultPeriod.year;

  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      month: 'Month must be between 1 and 12.',
    });
  }

  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, MESSAGES.INVALID_INPUT, {
      year: 'Year must be a valid 4-digit year.',
    });
  }

  const paddedMonth = String(month).padStart(2, '0');
  const lastDay = new Date(year, month, 0).getDate();
  const startDate = `${year}-${paddedMonth}-01T00:00:00+07:00`;
  const endDate = `${year}-${paddedMonth}-${String(lastDay).padStart(2, '0')}T23:59:59.999+07:00`;

  return {
    month,
    year,
    paddedMonth,
    lastDay,
    dateFilter: { gte: startDate, lte: endDate },
  };
}

/**
 * 1. Ringkasan Dashboard Utama (/api/v1/reports/summary)
 */
export const getMonthlySummary = async (workspaceId, query = {}) => {
  const { month, year, dateFilter } = resolvePeriodAndRange(query);

  const [wallets, incomeAgg, expenseAgg, expenseGrouped, budgets] = await Promise.all([
    prisma.wallet.findMany({
      where: { workspace_id: workspaceId },
      select: { id: true, name: true, type: true, balance: true },
      orderBy: { balance: 'desc' },
    }),
    prisma.transaction.aggregate({
      where: { workspace_id: workspaceId, type: 'INCOME', transaction_date: dateFilter },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.transaction.aggregate({
      where: { workspace_id: workspaceId, type: 'EXPENSE', transaction_date: dateFilter },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.transaction.groupBy({
      by: ['category_id'],
      where: { workspace_id: workspaceId, type: 'EXPENSE', transaction_date: dateFilter },
      _sum: { amount: true },
      _count: { id: true },
      orderBy: { _sum: { amount: 'desc' } },
    }),
    prisma.budget.findMany({
      where: { workspace_id: workspaceId, month, year },
      include: { category: { select: { id: true, name: true, type: true } } },
      orderBy: { amount: 'desc' },
    }),
  ]);

  const totalBalance = wallets.reduce((sum, w) => sum + Number(w.balance), 0);
  const totalIncome = Number(incomeAgg._sum.amount || 0);
  const totalExpense = Number(expenseAgg._sum.amount || 0);
  const netCashflow = totalIncome - totalExpense;
  const savingsRatePercentage =
    totalIncome > 0 ? Number((((totalIncome - totalExpense) / totalIncome) * 100).toFixed(2)) : 0;

  const spentByCategoryMap = new Map(
    expenseGrouped.map((item) => [item.category_id, Number(item._sum.amount || 0)])
  );

  const categoryIds = expenseGrouped.map((item) => item.category_id);
  const categories = categoryIds.length
    ? await prisma.category.findMany({
        where: { id: { in: categoryIds } },
        select: { id: true, name: true },
      })
    : [];

  const categoryNameMap = new Map(categories.map((cat) => [cat.id, cat.name]));

  const expenseByCategory = expenseGrouped.map((item) => {
    const amount = Number(item._sum.amount || 0);
    const percentage = totalExpense > 0 ? Number(((amount / totalExpense) * 100).toFixed(2)) : 0;

    return {
      category_id: item.category_id,
      category_name: categoryNameMap.get(item.category_id) || 'Unknown Category',
      transaction_count: item._count.id,
      total_amount: amount,
      percentage,
    };
  });

  const budgetsStatus = budgets.map((budget) => {
    const limitAmount = Number(budget.amount);
    const spentAmount = spentByCategoryMap.get(budget.category_id) || 0;
    const remainingAmount = limitAmount - spentAmount;
    const usagePercentage =
      limitAmount > 0 ? Number(((spentAmount / limitAmount) * 100).toFixed(2)) : 0;

    return {
      budget_id: budget.id,
      category_id: budget.category_id,
      category_name: budget.category?.name || 'Unknown Category',
      limit_amount: limitAmount,
      spent_amount: spentAmount,
      remaining_amount: remainingAmount,
      usage_percentage: usagePercentage,
      is_over_budget: spentAmount > limitAmount,
    };
  });

  return {
    period: { month, year },
    wallets_summary: {
      total_balance: totalBalance,
      wallets,
    },
    cashflow_summary: {
      total_income: totalIncome,
      income_count: incomeAgg._count.id,
      total_expense: totalExpense,
      expense_count: expenseAgg._count.id,
      net_cashflow: netCashflow,
      savings_rate_percentage: savingsRatePercentage,
    },
    expense_by_category: expenseByCategory,
    budgets_status: budgetsStatus,
  };
};

/**
 * 2. Data Grafik Dashboard (/api/v1/reports/charts)
 * Menyediakan format siap pakai untuk Line/Bar Chart, Donut/Pie Chart, dan Budget Comparison Chart
 */
export const getDashboardCharts = async (workspaceId, query = {}) => {
  const { month, year, paddedMonth, lastDay, dateFilter } = resolvePeriodAndRange(query);

  const [transactions, summaryData] = await Promise.all([
    prisma.transaction.findMany({
      where: {
        workspace_id: workspaceId,
        transaction_date: dateFilter,
      },
      select: {
        type: true,
        amount: true,
        transaction_date: true,
      },
      orderBy: { transaction_date: 'asc' },
    }),
    getMonthlySummary(workspaceId, { month, year }),
  ]);

  // A. Line / Bar Chart: Tren Harian Pemasukan vs Pengeluaran (Hari 1 s/d akhir bulan)
  const dailyMap = new Map();
  for (let day = 1; day <= lastDay; day++) {
    const dateKey = `${year}-${paddedMonth}-${String(day).padStart(2, '0')}`;
    dailyMap.set(dateKey, {
      date: dateKey,
      day,
      income: 0,
      expense: 0,
    });
  }

  for (const tx of transactions) {
    const wibDateStr = formatDate(tx.transaction_date).slice(0, 10); // "YYYY-MM-DD"
    const entry = dailyMap.get(wibDateStr);
    if (entry) {
      if (tx.type === 'INCOME') {
        entry.income += Number(tx.amount);
      } else if (tx.type === 'EXPENSE') {
        entry.expense += Number(tx.amount);
      }
    }
  }

  const dailyCashflowChart = Array.from(dailyMap.values());

  // B. Donut / Pie Chart: Distribusi Pengeluaran per Kategori
  const expenseCategoryChart = summaryData.expense_by_category.map((item) => ({
    label: item.category_name,
    value: item.total_amount,
    percentage: item.percentage,
  }));

  // C. Donut / Pie Chart: Komposisi Saldo per Dompet
  const totalBalance = summaryData.wallets_summary.total_balance;
  const walletDistributionChart = summaryData.wallets_summary.wallets.map((wallet) => {
    const bal = Number(wallet.balance);
    return {
      label: wallet.name,
      type: wallet.type,
      value: bal,
      percentage: totalBalance > 0 ? Number(((bal / totalBalance) * 100).toFixed(2)) : 0,
    };
  });

  // D. Grouped Bar Chart: Target Budget vs Realisasi Pengeluaran
  const budgetComparisonChart = summaryData.budgets_status.map((b) => ({
    category: b.category_name,
    limit: b.limit_amount,
    spent: b.spent_amount,
    remaining: Math.max(0, b.remaining_amount),
    usage_percentage: b.usage_percentage,
  }));

  return {
    period: { month, year },
    daily_cashflow_chart: dailyCashflowChart,
    expense_category_chart: expenseCategoryChart,
    wallet_distribution_chart: walletDistributionChart,
    budget_comparison_chart: budgetComparisonChart,
  };
};

/**
 * 3. Export Laporan Bulanan ke File Excel (.xlsx) (/api/v1/reports/export/excel)
 */
export const generateMonthlyExcelReport = async (workspaceId, userId, query = {}) => {
  const { month, year, paddedMonth, dateFilter } = resolvePeriodAndRange(query);

  const [workspace, user, summaryData, transactions] = await Promise.all([
    prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { name: true },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true, currency: true },
    }),
    getMonthlySummary(workspaceId, { month, year }),
    prisma.transaction.findMany({
      where: {
        workspace_id: workspaceId,
        transaction_date: dateFilter,
      },
      include: {
        wallet: { select: { name: true, type: true } },
        category: { select: { name: true } },
      },
      orderBy: [{ transaction_date: 'asc' }, { created_at: 'asc' }],
    }),
  ]);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Expense Tracker API';
  workbook.created = new Date();

  const headerStyle = {
    font: { bold: true, color: { argb: 'FFFFFFFF' } },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } },
    alignment: { vertical: 'middle', horizontal: 'center' },
  };
  const currencyFormat = '#,##0';

  // =========================================================
  // SHEET 1: Ringkasan Keuangan & Saldo Dompet
  // =========================================================
  const summarySheet = workbook.addWorksheet('Ringkasan Keuangan');
  summarySheet.columns = [
    { width: 28 },
    { width: 24 },
    { width: 20 },
  ];

  summarySheet.addRow(['LAPORAN KEUANGAN BULANAN']);
  summarySheet.getRow(1).font = { bold: true, size: 14 };
  summarySheet.addRow(['Workspace', workspace?.name || '-']);
  summarySheet.addRow(['Diunduh Oleh', user?.name || '-']);
  summarySheet.addRow(['Periode', `${paddedMonth}/${year}`]);
  summarySheet.addRow(['Mata Uang', user?.currency || 'IDR']);
  summarySheet.addRow(['Waktu Export (WIB)', formatDate()]);
  summarySheet.addRow([]);

  // Tabel Ringkasan Arus Kas
  const cashflowHeader = summarySheet.addRow(['RINGKASAN ARUS KAS', 'NOMINAL', 'JUMLAH TRANSAKSI']);
  cashflowHeader.eachCell((cell) => Object.assign(cell, headerStyle));

  const rIncome = summarySheet.addRow([
    'Total Pemasukan (INCOME)',
    summaryData.cashflow_summary.total_income,
    summaryData.cashflow_summary.income_count,
  ]);
  rIncome.getCell(2).numFmt = currencyFormat;

  const rExpense = summarySheet.addRow([
    'Total Pengeluaran (EXPENSE)',
    summaryData.cashflow_summary.total_expense,
    summaryData.cashflow_summary.expense_count,
  ]);
  rExpense.getCell(2).numFmt = currencyFormat;

  const rNet = summarySheet.addRow([
    'Arus Kas Bersih (Net Cashflow)',
    summaryData.cashflow_summary.net_cashflow,
    `${summaryData.cashflow_summary.savings_rate_percentage}% Savings Rate`,
  ]);
  rNet.font = { bold: true };
  rNet.getCell(2).numFmt = currencyFormat;

  summarySheet.addRow([]);

  // Tabel Saldo Dompet
  const walletHeader = summarySheet.addRow(['NAMA DOMPET', 'TIPE', 'SALDO SAAT INI']);
  walletHeader.eachCell((cell) => Object.assign(cell, headerStyle));

  for (const w of summaryData.wallets_summary.wallets) {
    const row = summarySheet.addRow([w.name, w.type, Number(w.balance)]);
    row.getCell(3).numFmt = currencyFormat;
  }

  const totalWalletRow = summarySheet.addRow([
    'TOTAL SALDO SEMUA DOMPET',
    '',
    summaryData.wallets_summary.total_balance,
  ]);
  totalWalletRow.font = { bold: true };
  totalWalletRow.getCell(3).numFmt = currencyFormat;

  // =========================================================
  // SHEET 2: Riwayat Transaksi
  // =========================================================
  const txSheet = workbook.addWorksheet('Riwayat Transaksi');
  txSheet.columns = [
    { header: 'No', key: 'no', width: 6 },
    { header: 'Tanggal (WIB)', key: 'date', width: 22 },
    { header: 'Tipe', key: 'type', width: 12 },
    { header: 'Kategori', key: 'category', width: 22 },
    { header: 'Dompet', key: 'wallet', width: 20 },
    { header: 'Nominal', key: 'amount', width: 18 },
    { header: 'Keterangan', key: 'description', width: 35 },
  ];

  txSheet.getRow(1).eachCell((cell) => Object.assign(cell, headerStyle));

  transactions.forEach((tx, index) => {
    const row = txSheet.addRow({
      no: index + 1,
      date: formatDate(tx.transaction_date),
      type: tx.type,
      category: tx.category?.name || '-',
      wallet: tx.wallet?.name || '-',
      amount: Number(tx.amount),
      description: tx.description || '-',
    });
    row.getCell('amount').numFmt = currencyFormat;
  });

  // =========================================================
  // SHEET 3: Status Anggaran (Budgets)
  // =========================================================
  const budgetSheet = workbook.addWorksheet('Status Anggaran');
  budgetSheet.columns = [
    { header: 'Kategori', key: 'category', width: 25 },
    { header: 'Batas Anggaran', key: 'limit', width: 20 },
    { header: 'Terpakai', key: 'spent', width: 20 },
    { header: 'Sisa Anggaran', key: 'remaining', width: 20 },
    { header: 'Persentase (%)', key: 'percentage', width: 16 },
    { header: 'Status', key: 'status', width: 16 },
  ];

  budgetSheet.getRow(1).eachCell((cell) => Object.assign(cell, headerStyle));

  for (const b of summaryData.budgets_status) {
    const row = budgetSheet.addRow({
      category: b.category_name,
      limit: b.limit_amount,
      spent: b.spent_amount,
      remaining: b.remaining_amount,
      percentage: `${b.usage_percentage}%`,
      status: b.is_over_budget ? 'OVER BUDGET' : 'AMAN',
    });
    row.getCell('limit').numFmt = currencyFormat;
    row.getCell('spent').numFmt = currencyFormat;
    row.getCell('remaining').numFmt = currencyFormat;
  }

  const safeWorkspaceSlug = (workspace?.name || 'Workspace')
    .trim()
    .replace(/[^a-zA-Z0-9-_]+/g, '-');
  const buffer = await workbook.xlsx.writeBuffer();
  const filename = `Laporan-${safeWorkspaceSlug}-${year}-${paddedMonth}.xlsx`;

  return { buffer, filename };
};