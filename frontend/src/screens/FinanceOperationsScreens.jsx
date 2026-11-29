import React, { useEffect, useState } from 'react';
import { useLanguage } from '../utils/i18n';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Monitor,
  Printer,
  RefreshCw,
  RotateCcw,
  Share2,
  Shield,
  ShieldCheck,
  Trash2,
  TrendingUp,
  UserCog,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { apiRequest, synchronizeOfflineQueue } from '../services/api';
import { clearSyncedFromQueue, getOfflineQueue } from '../services/offlineDb';
import {
  exportToCsv,
  formatDate,
  formatQtyNumber,
  formatQtyWithUnit,
  formatTZS,
  hasPermission,
  printHtmlDocument,
} from '../utils/format';
import {
  downloadBusinessReportPdf,
  openBusinessReportPdfPreview,
  shareBusinessReportPdf,
} from '../utils/pdfGenerator';
import { exportReportToExcel } from '../utils/excelGenerator';
import Pagination, { usePagination } from '../components/Pagination';

// ============================================================================
// SCREEN 19: EXPENSES MANAGEMENT
// ============================================================================
const DEFAULT_EXPENSE_CATEGORIES = [
  'Rent',
  'Electricity and water',
  'Internet',
  'Transportation',
  'Employee salaries',
  'Maintenance',
  'Cleaning',
  'Other expenses',
];

export function ExpensesScreen() {
  const { t } = useLanguage();
  const [expenses, setExpenses] = useState([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(DEFAULT_EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [description, setDescription] = useState('');
  const [message, setMessage] = useState(null);

  const loadExpenses = async () => {
    const res = await apiRequest('/expenses');
    setExpenses(res.expenses || []);
  };

  useEffect(() => {
    loadExpenses();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/expenses', {
        method: 'POST',
        body: JSON.stringify({
          title,
          category,
          amount: Number(amount),
          expense_date: expenseDate,
          payment_method: paymentMethod,
          description,
        }),
      });
      setTitle('');
      setAmount('');
      setDescription('');
      setMessage({ type: 'success', text: res.message });
      loadExpenses();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const expensesPg = usePagination(expenses, 5);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">{t('Operating Expenses')}</h1>
          <p className="text-xs text-slate-500">
            {t('Track daily operating expenses (strictly separated from inventory purchases)')}
          </p>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2 text-xs font-bold text-amber-900">
          {t('Total Recorded Expenses: {amount}', { amount: formatTZS(totalExpenses) })}
        </div>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold ${
            message.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {t(message.text)}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 shadow-sm"
      >
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">{t('Expense Title *')}</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('e.g. Monthly Shop Rent / LUKU Token')}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">{t('Category *')}</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
          >
            {DEFAULT_EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(c)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">{t('Amount (TZS) *')}</label>
          <input
            type="number"
            min="1"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">{t('Date')}</label>
          <input
            type="date"
            value={expenseDate}
            onChange={(e) => setExpenseDate(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">{t('Description')}</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
          >
            {t('+ Add Expense')}
          </button>
        </div>
      </form>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="table-region" role="region" aria-label={t('Operating expenses list')}>
          <table className="text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <th className="py-3 px-4 text-left font-bold">{t('Ref #')}</th>
                <th className="py-3 px-4 text-left font-bold">{t('Date')}</th>
                <th className="py-3 px-4 text-left font-bold">{t('Category')}</th>
                <th className="py-3 px-4 text-left font-bold">{t('Title & Description')}</th>
                <th className="py-3 px-4 text-right font-bold">{t('Amount (TZS)')}</th>
                <th className="py-3 px-4 text-left font-bold">{t('Recorded By')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {expensesPg.pageItems.map((e) => (
                <tr key={e.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-bold text-blue-600">{e.reference_number}</td>
                  <td className="py-3 px-4 text-slate-600">{formatDate(e.expense_date)}</td>
                  <td className="py-3 px-4">
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[11px]">
                      {t(e.category)}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-bold text-slate-900">{e.title}</p>
                    <p className="text-[11px] text-slate-400">{e.description}</p>
                  </td>
                  <td className="py-3 px-4 text-right font-extrabold text-amber-700">
                    {formatTZS(e.amount)}
                  </td>
                  <td className="py-3 px-4 text-slate-500">{e.recorded_by_name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination {...expensesPg.paginationProps} />
      </div>
    </div>
  );
}

// ============================================================================
// SCREEN 20: CASH REGISTER MANAGEMENT
// ============================================================================
export function CashRegisterScreen() {
  const { t } = useLanguage();
  const [data, setData] = useState(null);
  const [openingBalance, setOpeningBalance] = useState('500000');
  const [countedBalance, setCountedBalance] = useState('');
  const [notes, setNotes] = useState('');
  const [message, setMessage] = useState(null);

  const loadRegister = async () => {
    const res = await apiRequest('/cash-register');
    setData(res);
    if (res.active_session) {
      setCountedBalance(String(res.active_session.expected_closing_balance));
    }
  };

  useEffect(() => {
    loadRegister();
  }, []);

  const handleOpen = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/cash-register/open', {
        method: 'POST',
        body: JSON.stringify({ opening_balance: Number(openingBalance), opening_notes: notes }),
      });
      setMessage({ type: 'success', text: res.message });
      setNotes('');
      loadRegister();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const handleClose = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/cash-register/close', {
        method: 'POST',
        body: JSON.stringify({ actual_counted_balance: Number(countedBalance), closing_notes: notes }),
      });
      setMessage({
        type: 'success',
        key: '{message} Expected: {expected}, Counted: {counted}, Difference: {diff}',
        params: {
          rawMessage: res.message,
          expected: formatTZS(res.expected_closing_balance),
          counted: formatTZS(res.actual_counted_balance),
          diff: formatTZS(res.cash_difference),
        },
      });
      setNotes('');
      loadRegister();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const active = data?.active_session;
  const movements = data?.movements || [];
  const history = data?.history || [];
  const movementsPg = usePagination(movements, 5);
  const historyPg = usePagination(history, 5);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">{t('Cash Register & Daily Reconciliation')}</h1>
        <p className="text-xs text-slate-500">
          {t('Expected Closing Cash = Opening Balance + Cash Inflows (Sales & Repayments) − Cash Outflows (Expenses, Supplier Payments & Refunds)')}
        </p>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold ${
            message.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {message.params?.rawMessage
            ? t(message.key, { ...message.params, message: t(message.params.rawMessage) })
            : t(message.key || message.text, message.params)}
        </div>
      )}

      {active ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Active Session Summary Card (Matches Screen 20 Mockup) */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                  {t('ACTIVE SHIFT: {code}', { code: active.session_code })}
                </span>
                <p className="text-xs text-slate-500 mt-1">
                  {t('Opened by {name} at {date}', {
                    name: active.cashier_name,
                    date: formatDate(active.opened_at, true),
                  })}
                </p>
              </div>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">{t('Opening Balance:')}</span>
                <span className="font-bold text-slate-900">{formatTZS(active.opening_balance)}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">{t('Total Cash Inflows (Sales + Repayments):')}</span>
                <span className="font-bold text-emerald-600">+{formatTZS(active.cash_inflows)}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">{t('Total Cash Outflows (Expenses + Suppliers):')}</span>
                <span className="font-bold text-red-600">-{formatTZS(active.cash_outflows)}</span>
              </div>
              <div className="flex justify-between py-3 bg-blue-50/70 rounded-xl px-4 text-base font-extrabold text-blue-900">
                <span>{t('Expected Closing Balance:')}</span>
                <span>{formatTZS(active.expected_closing_balance)}</span>
              </div>
            </div>

            <form onSubmit={handleClose} className="pt-3 border-t border-slate-200 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t('Physically Counted Cash in Drawer (TZS) *')}
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={countedBalance}
                  onChange={(e) => setCountedBalance(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-extrabold"
                />
              </div>
              {countedBalance !== '' && (
                <div className="text-xs font-bold flex justify-between">
                  <span>{t('Calculated Cash Discrepancy / Difference:')}</span>
                  <span
                    className={
                      Number(countedBalance) - Number(active.expected_closing_balance) < 0
                        ? 'text-red-600'
                        : 'text-emerald-600'
                    }
                  >
                    {formatTZS(Number(countedBalance) - Number(active.expected_closing_balance))}
                  </span>
                </div>
              )}
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('Closing shift reconciliation notes...')}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold"
              >
                {t('Close & Reconcile Cash Session')}
              </button>
            </form>
          </div>

          {/* Live Cash Movements */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between">
            <div className="p-5">
              <h2 className="text-sm font-extrabold text-slate-900 mb-3">
                {t('Shift Cash Movements ({count})', { count: movements.length })}
              </h2>
              <div className="space-y-2 pr-1">
                {movementsPg.pageItems.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 bg-slate-50/70 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-800">{t(m.description)}</p>
                      <p className="text-[11px] text-slate-400">
                        {t(m.category)} · {formatDate(m.created_at, true)}
                      </p>
                    </div>
                    <span
                      className={`font-extrabold ${
                        m.direction === 'inflow' ? 'text-emerald-600' : 'text-red-600'
                      }`}
                    >
                      {m.direction === 'inflow' ? '+' : '-'}
                      {formatTZS(m.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <Pagination {...movementsPg.paginationProps} />
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleOpen}
          className="max-w-md bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
        >
          <h2 className="text-base font-extrabold text-slate-900">{t('Open New Cash Register Shift')}</h2>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t('Opening Cash Float Balance (TZS) *')}
            </label>
            <input
              type="number"
              min="0"
              required
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
            />
          </div>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('Opening shift notes...')}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold"
          >
            {t('Open Cash Register Session')}
          </button>
        </form>
      )}

      {/* Historical Sessions */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100">
          <h3 className="text-sm font-extrabold text-slate-900">{t('Historical Cash Sessions')}</h3>
        </div>
        <div className="table-region" role="region" aria-label={t('Historical cash sessions')}>
          <table className="text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <th className="py-3 px-4 text-left font-bold">{t('Session')}</th>
                <th className="py-3 px-4 text-left font-bold">{t('Employee')}</th>
                <th className="py-3 px-4 text-right font-bold">{t('Opening')}</th>
                <th className="py-3 px-4 text-right font-bold">{t('Expected')}</th>
                <th className="py-3 px-4 text-right font-bold">{t('Counted')}</th>
                <th className="py-3 px-4 text-right font-bold">{t('Difference')}</th>
                <th className="py-3 px-4 text-center font-bold">{t('Status')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {historyPg.pageItems.map((h) => (
                <tr key={h.id}>
                  <td className="py-3 px-4 font-bold text-blue-600">{h.session_code}</td>
                  <td className="py-3 px-4">{h.cashier_name}</td>
                  <td className="py-3 px-4 text-right">{formatTZS(h.opening_balance)}</td>
                  <td className="py-3 px-4 text-right font-bold">
                    {formatTZS(h.expected_closing_balance)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {h.actual_counted_balance !== null ? formatTZS(h.actual_counted_balance) : '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-bold">
                    {h.cash_difference !== null ? formatTZS(h.cash_difference) : '—'}
                  </td>
                  <td className="py-3 px-4 text-center uppercase font-bold text-[11px]">
                    {t(h.status)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination {...historyPg.paginationProps} />
      </div>
    </div>
  );
}

// ============================================================================
// SCREEN 21: RETURNS & WARRANTY MANAGEMENT
// ============================================================================
export function ReturnsWarrantyScreen() {
  const { t } = useLanguage();
  const [data, setData] = useState({ returns: [], warranties: [], claims: [] });
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [tab, setTab] = useState('returns');
  const [retForm, setRetForm] = useState(() => ({
    sale_id: '',
    product_id: '',
    quantity: 1,
    condition_status: 'resalable',
    resolution: 'exchange',
    reason: t('Defective / Customer exchange request'),
  }));
  const [warForm, setWarForm] = useState(() => ({
    sale_id: '',
    product_id: '',
    duration_months: 12,
    serial_or_imei: '',
    notes: t('12-Month Store & Manufacturer Warranty'),
  }));
  const [claimForm, setClaimForm] = useState({
    warranty_id: '',
    issue_description: '',
    resolution: 'repaired',
    resolution_notes: '',
  });
  const [message, setMessage] = useState(null);

  const loadAll = async () => {
    const [rwRes, sRes, pRes] = await Promise.all([
      apiRequest('/returns-warranties'),
      apiRequest('/sales'),
      apiRequest('/products?status=active'),
    ]);
    setData(rwRes);
    const sList = sRes.sales || [];
    const pList = pRes.products || [];
    setSales(sList);
    setProducts(pList);
    if (sList.length > 0 && pList.length > 0) {
      setRetForm((f) => ({
        ...f,
        sale_id: f.sale_id || sList[0].id,
        product_id: f.product_id || pList[0].id,
      }));
      setWarForm((f) => ({
        ...f,
        sale_id: f.sale_id || sList[0].id,
        product_id: f.product_id || pList[0].id,
      }));
    }
    if ((rwRes.warranties || []).length > 0) {
      setClaimForm((f) => ({ ...f, warranty_id: f.warranty_id || rwRes.warranties[0].id }));
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const returnsPg = usePagination(data.returns || [], 5);
  const warrantiesPg = usePagination(data.warranties || [], 5);
  const claimsPg = usePagination(data.claims || [], 5);

  const handleCreateReturn = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/returns', {
        method: 'POST',
        body: JSON.stringify(retForm),
      });
      setMessage({ type: 'success', text: res.message });
      loadAll();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const handleRegisterWarranty = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/warranties', {
        method: 'POST',
        body: JSON.stringify(warForm),
      });
      setMessage({ type: 'success', text: res.message });
      loadAll();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const handleCreateClaim = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/warranty-claims', {
        method: 'POST',
        body: JSON.stringify(claimForm),
      });
      setMessage({ type: 'success', text: res.message });
      setClaimForm((f) => ({ ...f, issue_description: '', resolution_notes: '' }));
      loadAll();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">{t('Product Returns & Warranty Claims')}</h1>
        <p className="text-xs text-slate-500">
          {t('Process sale-linked returns (resalable items restock automatically) and track product warranty expiry & claims')}
        </p>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold ${
            message.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {t(message.text)}
        </div>
      )}

      <div className="flex gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab('returns')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 ${
            tab === 'returns' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500'
          }`}
        >
          {t('Product Returns ({count})', { count: data.returns.length })}
        </button>
        <button
          type="button"
          onClick={() => setTab('warranties')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 ${
            tab === 'warranties'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500'
          }`}
        >
          {t('Active & Expired Warranties ({count})', { count: data.warranties.length })}
        </button>
        <button
          type="button"
          onClick={() => setTab('claims')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 ${
            tab === 'claims' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500'
          }`}
        >
          {t('Warranty Claims ({count})', { count: data.claims.length })}
        </button>
      </div>

      {tab === 'returns' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateReturn}
            className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-3 gap-4"
          >
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('Original Sale *')}</label>
              <select
                value={retForm.sale_id}
                onChange={(e) => setRetForm({ ...retForm, sale_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
              >
                {sales.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.receipt_number} — {t(s.customer_name)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('Returned Product *')}</label>
              <select
                value={retForm.product_id}
                onChange={(e) => setRetForm({ ...retForm, product_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('Product Condition *')}</label>
              <select
                value={retForm.condition_status}
                onChange={(e) => setRetForm({ ...retForm, condition_status: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
              >
                <option value="resalable">{t('Resalable (Auto-Restock Inventory)')}</option>
                <option value="damaged">{t('Damaged (Do Not Restock)')}</option>
                <option value="under_inspection">{t('Under Inspection')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('Resolution *')}</label>
              <select
                value={retForm.resolution}
                onChange={(e) => setRetForm({ ...retForm, resolution: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
              >
                <option value="exchange">{t('Product Exchange')}</option>
                <option value="cash_refund">{t('Cash Refund (Cash Outflow)')}</option>
                <option value="store_credit">{t('Store Credit')}</option>
                <option value="no_refund_policy">{t('Return Without Refund (Approved Policy)')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('Reason *')}</label>
              <input
                type="text"
                required
                value={retForm.reason}
                onChange={(e) => setRetForm({ ...retForm, reason: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold"
              >
                {t('+ Process Return')}
              </button>
            </div>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="table-region" tabIndex={0} role="region" aria-label={t('Product returns table')}>
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <th className="py-3 px-4 text-left font-bold">{t('Return #')}</th>
                  <th className="py-3 px-4 text-left font-bold">{t('Sale Ref')}</th>
                  <th className="py-3 px-4 text-left font-bold">{t('Reason')}</th>
                  <th className="py-3 px-4 text-left font-bold">{t('Resolution')}</th>
                  <th className="py-3 px-4 text-center font-bold">{t('Status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {returnsPg.pageItems.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4 font-bold text-blue-600">{r.return_number}</td>
                    <td className="py-3 px-4 font-semibold">{r.sale_receipt_number}</td>
                    <td className="py-3 px-4">{t(r.reason)}</td>
                    <td className="py-3 px-4 capitalize">{t(r.resolution)}</td>
                    <td className="py-3 px-4 text-center">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                        {t(r.status)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
            <Pagination {...returnsPg.paginationProps} />
          </div>
        </div>
      )}

      {tab === 'warranties' && (
        <div className="space-y-4">
          <form
            onSubmit={handleRegisterWarranty}
            className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-4 gap-4"
          >
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('Original Sale')}</label>
              <select
                value={warForm.sale_id}
                onChange={(e) => setWarForm({ ...warForm, sale_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
              >
                {sales.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.receipt_number}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('Product')}</label>
              <select
                value={warForm.product_id}
                onChange={(e) => setWarForm({ ...warForm, product_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t('Duration (Months)')}
              </label>
              <input
                type="number"
                min="1"
                value={warForm.duration_months}
                onChange={(e) => setWarForm({ ...warForm, duration_months: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold"
              >
                {t('+ Register Warranty')}
              </button>
            </div>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="table-region" tabIndex={0} role="region" aria-label={t('Warranties table')}>
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <th className="py-3 px-4 text-left font-bold">{t('Warranty #')}</th>
                  <th className="py-3 px-4 text-left font-bold">{t('Product')}</th>
                  <th className="py-3 px-4 text-left font-bold">{t('Customer')}</th>
                  <th className="py-3 px-4 text-left font-bold">{t('Sale Date')}</th>
                  <th className="py-3 px-4 text-left font-bold">{t('Expiry Date')}</th>
                  <th className="py-3 px-4 text-center font-bold">{t('Status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {warrantiesPg.pageItems.map((w) => (
                  <tr key={w.id}>
                    <td className="py-3 px-4 font-bold text-blue-600">{w.warranty_number}</td>
                    <td className="py-3 px-4 font-bold">{w.product_name}</td>
                    <td className="py-3 px-4">{t(w.customer_name)}</td>
                    <td className="py-3 px-4">{formatDate(w.sale_date)}</td>
                    <td className="py-3 px-4 font-semibold">{formatDate(w.expiry_date)}</td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                          w.status === 'active'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {t(w.status)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
            <Pagination {...warrantiesPg.paginationProps} />
          </div>
        </div>
      )}

      {tab === 'claims' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateClaim}
            className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-4 gap-4"
          >
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('Warranty')}</label>
              <select
                value={claimForm.warranty_id}
                onChange={(e) => setClaimForm({ ...claimForm, warranty_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
              >
                {data.warranties.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.warranty_number} — {w.product_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('Issue *')}</label>
              <input
                type="text"
                required
                value={claimForm.issue_description}
                onChange={(e) => setClaimForm({ ...claimForm, issue_description: e.target.value })}
                placeholder={t('Describe fault...')}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('Resolution')}</label>
              <select
                value={claimForm.resolution}
                onChange={(e) => setClaimForm({ ...claimForm, resolution: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
              >
                <option value="repaired">{t('Repaired')}</option>
                <option value="replaced">{t('Replaced')}</option>
                <option value="rejected">{t('Rejected')}</option>
                <option value="pending">{t('Pending Inspection')}</option>
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold"
              >
                {t('+ Record Claim')}
              </button>
            </div>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="table-region" tabIndex={0} role="region" aria-label={t('Warranty claims table')}>
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <th className="py-3 px-4 text-left font-bold">{t('Claim #')}</th>
                  <th className="py-3 px-4 text-left font-bold">{t('Warranty #')}</th>
                  <th className="py-3 px-4 text-left font-bold">{t('Product')}</th>
                  <th className="py-3 px-4 text-left font-bold">{t('Issue')}</th>
                  <th className="py-3 px-4 text-center font-bold">{t('Resolution')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {claimsPg.pageItems.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 px-4 font-bold text-blue-600">{c.claim_number}</td>
                    <td className="py-3 px-4 font-semibold">{c.warranty_number}</td>
                    <td className="py-3 px-4">{c.product_name}</td>
                    <td className="py-3 px-4">{c.issue_description}</td>
                    <td className="py-3 px-4 text-center uppercase font-bold text-[11px]">
                      {t(c.resolution)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
            <Pagination {...claimsPg.paginationProps} />
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// SCREEN 22: REPORTS & ANALYTICS (AT-19, AT-20)
// 5 strictly separated, non-duplicating report views + pure PDF sharing + Excel
// ============================================================================
export function ReportsScreen({ user, settings }) {
  const { t } = useLanguage();
  const isAdmin = (user?.role_slugs || []).includes('owner');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [startDate, setStartDate] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [tab, setTab] = useState('sales');
  const [error, setError] = useState(null);
  const [actionFeedback, setActionFeedback] = useState('');
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareScope, setShareScope] = useState('full');
  const [shareFeedback, setShareFeedback] = useState('');
  const [sharingPdf, setSharingPdf] = useState(false);

  useEffect(() => {
    if (!isAdmin && (tab === 'inventory' || tab === 'finance')) {
      setTab('sales');
    }
  }, [isAdmin, tab]);

  const loadReports = async (reportType = 'overview') => {
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest(
        `/reports?type=${reportType}&start_date=${startDate}&end_date=${endDate}`
      );
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports(tab === 'finance' && isAdmin ? 'financial' : 'overview');
  }, [tab, startDate, endDate, isAdmin]);

  const canSeeInventoryValuation = Boolean(
    isAdmin && data?.inventory_valuation_permitted !== false && data?.inventory_report
  );
  const canSeeProfitLoss = Boolean(
    isAdmin && data?.financials_permitted && data?.profit_loss_report
  );

  // 1. Sales & Products datasets (ONLY sold & credited items)
  const salesDaily = data?.sales_report?.daily_sales || [];
  const cashProductsDaily = data?.sales_report?.cash_products_daily || [];
  const creditProductsDaily = data?.sales_report?.credit_products_daily || [];

  const salesTotals = {
    transactions: salesDaily.reduce((s, r) => s + Number(r.transactions_count || 0), 0),
    cash: salesDaily.reduce((s, r) => s + Number(r.cash_sales_total || 0), 0),
    credit: salesDaily.reduce((s, r) => s + Number(r.credit_sales_total || 0), 0),
    creditPaid: salesDaily.reduce((s, r) => s + Number(r.credit_paid_total || 0), 0),
    creditRemaining: salesDaily.reduce((s, r) => s + Number(r.credit_remaining_total || 0), 0),
    grandTotal: salesDaily.reduce((s, r) => s + Number(r.day_total || 0), 0),
    cashQty: cashProductsDaily.reduce((s, r) => s + Number(r.qty_sold || 0), 0),
    cashProductsTotal: cashProductsDaily.reduce((s, r) => s + Number(r.cash_total || 0), 0),
    creditQty: creditProductsDaily.reduce((s, r) => s + Number(r.qty_sold || 0), 0),
    creditLineTotal: creditProductsDaily.reduce((s, r) => s + Number(r.line_total || 0), 0),
    creditLinePaid: creditProductsDaily.reduce((s, r) => s + Number(r.amount_paid || 0), 0),
    creditLineRemaining: creditProductsDaily.reduce((s, r) => s + Number(r.amount_remaining || 0), 0),
  };

  // 2. Sales by Employee & Admin datasets
  const empDaily = data?.employee_report?.daily_sales || [];
  const empProducts = data?.employee_report?.products_daily || [];
  const empTotals = {
    sellersCount: new Set(empDaily.map((r) => r.user_id)).size,
    transactions: empDaily.reduce((s, r) => s + Number(r.transactions_count || 0), 0),
    cash: empDaily.reduce((s, r) => s + Number(r.cash_sales || 0), 0),
    credit: empDaily.reduce((s, r) => s + Number(r.credit_sales || 0), 0),
    creditPaid: empDaily.reduce((s, r) => s + Number(r.credit_paid || 0), 0),
    creditRemaining: empDaily.reduce((s, r) => s + Number(r.credit_remaining || 0), 0),
    totalSales: empDaily.reduce((s, r) => s + Number(r.total_sales || 0), 0),
    productsQty: empProducts.reduce((s, r) => s + Number(r.qty_sold || 0), 0),
    productsAmount: empProducts.reduce((s, r) => s + Number(r.total_amount || 0), 0),
  };

  // 3. Expenses Report datasets
  const expDaily = data?.expenses_report?.daily_totals || [];
  const expEntries = data?.expenses_report?.entries || [];
  const expTotals = data?.expenses_report?.totals || {
    entries_count: 0,
    days_count: 0,
    grand_total: 0,
  };

  // 4. Inventory & Valuation datasets (Admin only)
  const invItems = canSeeInventoryValuation ? data?.inventory_report?.items || [] : [];
  const invCategories = canSeeInventoryValuation ? data?.inventory_report?.by_category || [] : [];
  const invTotals = canSeeInventoryValuation
    ? data?.inventory_report?.totals || {}
    : {};

  // 5. Profit & Loss datasets (Admin only)
  const plProducts = canSeeProfitLoss ? data?.profit_loss_report?.by_product || [] : [];
  const plTotals = canSeeProfitLoss ? data?.profit_loss_report?.totals || {} : {};
  const plRevenueSum = plProducts.reduce((s, r) => s + Number(r.revenue || 0), 0);
  const plCogsSum = plProducts.reduce((s, r) => s + Number(r.cogs || 0), 0);
  const plQtySum = plProducts.reduce((s, r) => s + Number(r.qty_sold || 0), 0);

  const filterKey = `${startDate}|${endDate}|${tab}`;
  const salesDailyPg = usePagination(salesDaily, 5, filterKey);
  const cashProductsPg = usePagination(cashProductsDaily, 5, filterKey);
  const creditProductsPg = usePagination(creditProductsDaily, 5, filterKey);
  const empDailyPg = usePagination(empDaily, 5, filterKey);
  const empProductsPg = usePagination(empProducts, 5, filterKey);
  const expDailyPg = usePagination(expDaily, 5, filterKey);
  const expEntriesPg = usePagination(expEntries, 5, filterKey);
  const invItemsPg = usePagination(invItems, 5, filterKey);
  const invCategoriesPg = usePagination(invCategories, 5, filterKey);
  const plProductsPg = usePagination(plProducts, 5, filterKey);

  const visibleTabs = [
    { id: 'sales', label: 'Sales & Products' },
    { id: 'employees', label: 'Sales by Employee' },
    { id: 'expenses', label: 'Expenses Report' },
    ...(isAdmin ? [{ id: 'inventory', label: 'Inventory & Valuation' }] : []),
    ...(isAdmin ? [{ id: 'finance', label: 'Profit & Loss' }] : []),
  ];

  const activeTabLabel =
    visibleTabs.find((item) => item.id === tab)?.label || 'Sales & Products';

  const pdfPayloadOptions = {
    reportData: data,
    scope: shareScope,
    activeTab: tab,
    startDate,
    endDate,
    settings,
    isAdmin,
    t,
  };

  const handleSharePdf = async () => {
    if (!data) return;
    setSharingPdf(true);
    setShareFeedback('');
    try {
      const result = await shareBusinessReportPdf(pdfPayloadOptions);
      if (result.status === 'shared') {
        setShareFeedback(
          t('PDF report shared successfully ({pages} page(s)): {filename}', {
            pages: result.pageCount,
            filename: result.filename,
          })
        );
      } else if (result.status === 'downloaded_fallback') {
        setShareFeedback(
          t('PDF downloaded ({filename}). Your browser does not support direct file sharing — attach the downloaded PDF in WhatsApp or Email.', {
            filename: result.filename,
          })
        );
      }
    } catch {
      setShareFeedback(t('Could not share PDF report. Please use Download PDF instead.'));
    } finally {
      setSharingPdf(false);
    }
  };

  const handleDownloadPdf = () => {
    if (!data) return;
    const result = downloadBusinessReportPdf(pdfPayloadOptions);
    setShareFeedback(
      t('PDF report downloaded ({pages} page(s)): {filename}', {
        pages: result.pageCount,
        filename: result.filename,
      })
    );
  };

  const handlePreviewPdf = () => {
    if (!data) return;
    openBusinessReportPdfPreview(pdfPayloadOptions);
  };

  const handleExportExcel = () => {
    if (!data) return;
    const result = exportReportToExcel({
      tab,
      data,
      startDate,
      endDate,
      settings,
      isAdmin,
      t,
    });
    if (result) {
      setActionFeedback(
        t('Excel report exported ({sheets} sheet(s)): {filename}', {
          sheets: result.sheetCount,
          filename: result.filename,
        })
      );
      setTimeout(() => setActionFeedback(''), 4000);
    }
  };

  const pdfSectionsChecklist = [
    {
      id: 'sales',
      title: t('Sales & Products'),
      desc: t('Daily sales totals, cash-only sold products, and credit sales (paid & remaining)'),
    },
    {
      id: 'employees',
      title: t('Sales by Employee'),
      desc: t('Daily cash & credit sales and products sold by Employees & Admin'),
    },
    {
      id: 'expenses',
      title: t('Expenses Report'),
      desc: t('Daily expense totals, cumulative total up to {date}, and detailed entries', { date: endDate }),
    },
    ...(canSeeInventoryValuation
      ? [
          {
            id: 'inventory',
            title: t('Inventory & Valuation'),
            desc: t('Warehouse stock quantities, stock valuation, and sold vs remaining by product & category'),
          },
        ]
      : []),
    ...(canSeeProfitLoss
      ? [
          {
            id: 'finance',
            title: t('Profit & Loss'),
            desc: t('Profit & loss per product, grand totals, and overall business net P&L'),
          },
        ]
      : []),
  ];

  const includedChecklist =
    shareScope === 'full'
      ? pdfSectionsChecklist
      : pdfSectionsChecklist.filter((s) => s.id === tab);

  return (
    <div className="space-y-5">
      {/* Header & Controls — Export PDF removed; Share Report shares a genuine PDF document */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">
            {t('Reports & Financial Analytics')}
          </h1>
          <p className="text-xs text-slate-500">
            {isAdmin
              ? t('Sales, Employee, Expenses, Inventory & Profit/Loss reports with PDF sharing & Excel export')
              : t('Sales, Employee, and Expenses operational reports with PDF sharing & Excel export')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label={t('From date')}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
          />
          <input
            type="date"
            aria-label={t('To date')}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
          />
          <button
            type="button"
            onClick={() => {
              setShareScope('full');
              setShareFeedback('');
              setShowShareModal(true);
            }}
            disabled={!data || loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold shadow-sm transition"
          >
            <Share2 className="w-3.5 h-3.5" /> {t('Share Report (PDF)')}
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={!data || loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold shadow-sm transition"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> {t('Export Excel')}
          </button>
        </div>
      </div>

      {actionFeedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-between gap-2">
          <span>{actionFeedback}</span>
          <button
            type="button"
            onClick={() => setActionFeedback('')}
            className="text-emerald-700 hover:text-emerald-900"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Share Report (PDF Document Only — No Plain Text) Modal */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {t('Share Report as PDF')}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {t('Period: {start} to {end}', { start: startDate, end: endDate })}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label={t('Close')}
                onClick={() => setShowShareModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {shareFeedback && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                {shareFeedback}
              </div>
            )}

            {/* Scope Selector: Full Report PDF (Default) vs Current Tab PDF */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShareScope('full')}
                className={`p-3 rounded-xl border text-left transition ${
                  shareScope === 'full'
                    ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <p className="text-xs font-extrabold text-slate-900">
                  {t('Full Report (PDF)')}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {t('All permitted report sections in one organized PDF file')}
                </p>
              </button>
              <button
                type="button"
                onClick={() => setShareScope('current')}
                className={`p-3 rounded-xl border text-left transition ${
                  shareScope === 'current'
                    ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <p className="text-xs font-extrabold text-slate-900">
                  {t('Current Tab Only (PDF)')}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {t(activeTabLabel)}
                </p>
              </button>
            </div>

            {/* PDF Contents Checklist */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
              <p className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wide">
                {t('Sections Included in PDF Document')}
              </p>
              <ul className="space-y-1.5">
                {includedChecklist.map((sec, idx) => (
                  <li key={sec.id} className="flex items-start gap-2 text-xs">
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <div>
                      <p className="font-bold text-slate-900">{sec.title}</p>
                      <p className="text-[11px] text-slate-500">{sec.desc}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {/* Pure PDF Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleSharePdf}
                disabled={sharingPdf}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold transition"
              >
                <Share2 className="w-3.5 h-3.5 shrink-0" />
                {sharingPdf ? t('Preparing PDF...') : t('Share PDF Document')}
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
              >
                <Download className="w-3.5 h-3.5 shrink-0" /> {t('Download PDF')}
              </button>
              <button
                type="button"
                onClick={handlePreviewPdf}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold transition"
              >
                <Eye className="w-3.5 h-3.5 shrink-0" /> {t('Preview PDF')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5 Strictly Non-Duplicating Report Tabs */}
      <div className="flex gap-2 border-b border-slate-200 overflow-x-auto">
        {visibleTabs.map((tabItem) => (
          <button
            key={tabItem.id}
            type="button"
            onClick={() => setTab(tabItem.id)}
            className={`px-4 py-2.5 text-xs font-bold border-b-2 whitespace-nowrap transition ${
              tab === tabItem.id
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {t(tabItem.label)}
          </button>
        ))}
      </div>

      {error ? (
        <div className="p-6 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
          {t(error)}
        </div>
      ) : loading && !data ? (
        <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center text-xs text-slate-500 font-semibold">
          {t('Loading report data...')}
        </div>
      ) : (
        <>
          {/* ============================================================== */}
          {/* TAB 1: SALES & PRODUCTS (ONLY SOLD & CREDITED ITEMS BY DAY)    */}
          {/* ============================================================== */}
          {tab === 'sales' && (
            <div className="space-y-5">
              {/* Tab-Specific KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">{t('Total Period Sales')}</p>
                  <p className="text-lg font-extrabold text-blue-600 mt-1">
                    {formatTZS(salesTotals.grandTotal)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {t('{count} completed sale(s)', { count: salesTotals.transactions })}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">{t('Cash-Only Sales')}</p>
                  <p className="text-lg font-extrabold text-emerald-600 mt-1">
                    {formatTZS(salesTotals.cash)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {t('{qty} unit(s) sold by cash', { qty: formatQtyNumber(salesTotals.cashQty) })}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">{t('Credit Sales (Paid)')}</p>
                  <p className="text-lg font-extrabold text-amber-700 mt-1">
                    {formatTZS(salesTotals.credit)}
                  </p>
                  <p className="text-[11px] text-emerald-600 font-semibold mt-0.5">
                    {t('Paid: {amount}', { amount: formatTZS(salesTotals.creditPaid) })}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">{t('Credit Remaining')}</p>
                  <p className="text-lg font-extrabold text-red-600 mt-1">
                    {formatTZS(salesTotals.creditRemaining)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {t('Unpaid balance from period credit sales')}
                  </p>
                </div>
              </div>

              {/* 1A: Daily Sales Totals by Day */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70">
                  <h2 className="text-xs font-extrabold text-slate-900">
                    {t('Daily Sales Totals by Day')}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {t('Total sales recorded for each day with cash and credit breakdown')}
                  </p>
                </div>
                <div className="table-region" tabIndex={0} role="region" aria-label={t('Daily Sales Totals by Day')}>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <th className="py-3 px-4 text-left font-bold">{t('Date')}</th>
                        <th className="py-3 px-4 text-center font-bold">{t('Sales Count')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Cash Sales')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Credit Sales')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Credit Paid')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Credit Remaining')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Daily Total')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {salesDailyPg.pageItems.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-400">
                            {t('No sales recorded in this period.')}
                          </td>
                        </tr>
                      ) : (
                        salesDailyPg.pageItems.map((row) => (
                          <tr key={row.sale_day}>
                            <td className="py-3 px-4 font-bold text-slate-900 whitespace-nowrap">
                              {formatDate(row.sale_day)}
                            </td>
                            <td className="py-3 px-4 text-center font-semibold">
                              {row.transactions_count}
                            </td>
                            <td className="py-3 px-4 text-right font-bold text-emerald-700 whitespace-nowrap">
                              {formatTZS(row.cash_sales_total)}
                            </td>
                            <td className="py-3 px-4 text-right font-semibold text-amber-700 whitespace-nowrap">
                              {formatTZS(row.credit_sales_total)}
                            </td>
                            <td className="py-3 px-4 text-right font-semibold text-emerald-600 whitespace-nowrap">
                              {formatTZS(row.credit_paid_total)}
                            </td>
                            <td className="py-3 px-4 text-right font-bold text-red-600 whitespace-nowrap">
                              {formatTZS(row.credit_remaining_total)}
                            </td>
                            <td className="py-3 px-4 text-right font-extrabold text-slate-900 whitespace-nowrap">
                              {formatTZS(row.day_total)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    {salesDaily.length > 0 && (
                      <tfoot>
                        <tr className="bg-slate-100/90 border-t-2 border-slate-300 font-extrabold text-slate-900">
                          <td className="py-3 px-4">{t('GRAND TOTAL')}</td>
                          <td className="py-3 px-4 text-center">{salesTotals.transactions}</td>
                          <td className="py-3 px-4 text-right text-emerald-700 whitespace-nowrap">
                            {formatTZS(salesTotals.cash)}
                          </td>
                          <td className="py-3 px-4 text-right text-amber-700 whitespace-nowrap">
                            {formatTZS(salesTotals.credit)}
                          </td>
                          <td className="py-3 px-4 text-right text-emerald-600 whitespace-nowrap">
                            {formatTZS(salesTotals.creditPaid)}
                          </td>
                          <td className="py-3 px-4 text-right text-red-600 whitespace-nowrap">
                            {formatTZS(salesTotals.creditRemaining)}
                          </td>
                          <td className="py-3 px-4 text-right text-blue-700 whitespace-nowrap">
                            {formatTZS(salesTotals.grandTotal)}
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
                <Pagination {...salesDailyPg.paginationProps} />
              </div>

              {/* 1B: Products Sold by Cash Only (By Day) */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 bg-emerald-50/50">
                  <h2 className="text-xs font-extrabold text-emerald-900">
                    {t('Products Sold by Cash Only (By Day)')}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {t('Only products sold for full cash are listed; unsold items are excluded.')}
                  </p>
                </div>
                <div className="table-region" tabIndex={0} role="region" aria-label={t('Products Sold by Cash Only (By Day)')}>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <th className="py-3 px-4 text-left font-bold">{t('Date')}</th>
                        <th className="py-3 px-4 text-left font-bold">{t('Product')}</th>
                        <th className="py-3 px-4 text-left font-bold">{t('Category')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Qty Sold')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Cash Total')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {cashProductsPg.pageItems.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-slate-400">
                            {t('No cash-only product sales recorded in this period.')}
                          </td>
                        </tr>
                      ) : (
                        cashProductsPg.pageItems.map((item, idx) => (
                          <tr key={`${item.sale_day}-${item.product_id}-${idx}`}>
                            <td className="py-3 px-4 font-semibold text-slate-700 whitespace-nowrap">
                              {formatDate(item.sale_day)}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-bold text-slate-900">{item.product_name}</p>
                              <p className="text-[10px] text-slate-400">{item.sku}</p>
                            </td>
                            <td className="py-3 px-4 text-slate-500">{t(item.category_name)}</td>
                            <td className="py-3 px-4 text-right font-bold whitespace-nowrap">
                              {formatQtyWithUnit(item.qty_sold, item.unit)}
                            </td>
                            <td className="py-3 px-4 text-right font-extrabold text-emerald-700 whitespace-nowrap">
                              {formatTZS(item.cash_total)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    {cashProductsDaily.length > 0 && (
                      <tfoot>
                        <tr className="bg-slate-100/90 border-t-2 border-slate-300 font-extrabold text-slate-900">
                          <td className="py-3 px-4" colSpan={3}>{t('GRAND TOTAL')}</td>
                          <td className="py-3 px-4 text-right">{formatQtyNumber(salesTotals.cashQty)}</td>
                          <td className="py-3 px-4 text-right text-emerald-700 whitespace-nowrap">
                            {formatTZS(salesTotals.cashProductsTotal)}
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
                <Pagination {...cashProductsPg.paginationProps} />
              </div>

              {/* 1C: Products Sold on Credit (By Day) — Showing Paid & Remaining */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 bg-amber-50/60">
                  <h2 className="text-xs font-extrabold text-amber-900">
                    {t('Products Sold on Credit (By Day)')}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {t('Credit products showing amount already paid and remaining balance per item')}
                  </p>
                </div>
                <div className="table-region" tabIndex={0} role="region" aria-label={t('Products Sold on Credit (By Day)')}>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <th className="py-3 px-4 text-left font-bold">{t('Date')}</th>
                        <th className="py-3 px-4 text-left font-bold">{t('Receipt #')}</th>
                        <th className="py-3 px-4 text-left font-bold">{t('Customer')}</th>
                        <th className="py-3 px-4 text-left font-bold">{t('Product')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Qty')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Credit Total')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Amount Paid')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Balance Remaining')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {creditProductsPg.pageItems.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-8 text-center text-slate-400">
                            {t('No credit sales recorded in this period.')}
                          </td>
                        </tr>
                      ) : (
                        creditProductsPg.pageItems.map((item, idx) => (
                          <tr key={`${item.sale_id}-${item.product_id}-${idx}`}>
                            <td className="py-3 px-4 font-semibold text-slate-700 whitespace-nowrap">
                              {formatDate(item.sale_day)}
                            </td>
                            <td className="py-3 px-4 font-mono text-[11px] font-bold text-blue-700 whitespace-nowrap">
                              {item.receipt_number}
                            </td>
                            <td className="py-3 px-4 font-semibold text-slate-800">
                              {t(item.customer_name)}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-bold text-slate-900">{item.product_name}</p>
                              <p className="text-[10px] text-slate-400">{t(item.category_name)}</p>
                            </td>
                            <td className="py-3 px-4 text-right font-semibold whitespace-nowrap">
                              {formatQtyWithUnit(item.qty_sold, item.unit)}
                            </td>
                            <td className="py-3 px-4 text-right font-bold text-slate-900 whitespace-nowrap">
                              {formatTZS(item.line_total)}
                            </td>
                            <td className="py-3 px-4 text-right font-bold text-emerald-600 whitespace-nowrap">
                              {formatTZS(item.amount_paid)}
                            </td>
                            <td className="py-3 px-4 text-right font-extrabold text-red-600 whitespace-nowrap">
                              {formatTZS(item.amount_remaining)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    {creditProductsDaily.length > 0 && (
                      <tfoot>
                        <tr className="bg-slate-100/90 border-t-2 border-slate-300 font-extrabold text-slate-900">
                          <td className="py-3 px-4" colSpan={4}>{t('GRAND TOTAL')}</td>
                          <td className="py-3 px-4 text-right">{formatQtyNumber(salesTotals.creditQty)}</td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {formatTZS(salesTotals.creditLineTotal)}
                          </td>
                          <td className="py-3 px-4 text-right text-emerald-700 whitespace-nowrap">
                            {formatTZS(salesTotals.creditLinePaid)}
                          </td>
                          <td className="py-3 px-4 text-right text-red-600 whitespace-nowrap">
                            {formatTZS(salesTotals.creditLineRemaining)}
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
                <Pagination {...creditProductsPg.paginationProps} />
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: SALES BY EMPLOYEE & ADMIN (DAILY CASH/CREDIT + ITEMS)   */}
          {/* ============================================================== */}
          {tab === 'employees' && (
            <div className="space-y-5">
              {/* Tab-Specific KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">{t('Active Sellers')}</p>
                  <p className="text-lg font-extrabold text-slate-900 mt-1">
                    {empTotals.sellersCount}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {t('Employees & Admin with sales')}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">{t('Seller Cash Sales')}</p>
                  <p className="text-lg font-extrabold text-emerald-600 mt-1">
                    {formatTZS(empTotals.cash)}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">{t('Seller Credit Sales')}</p>
                  <p className="text-lg font-extrabold text-amber-700 mt-1">
                    {formatTZS(empTotals.credit)}
                  </p>
                  <p className="text-[11px] text-red-600 font-semibold mt-0.5">
                    {t('Remaining: {amount}', { amount: formatTZS(empTotals.creditRemaining) })}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">{t('Total Products Sold')}</p>
                  <p className="text-lg font-extrabold text-blue-600 mt-1">
                    {formatQtyNumber(empTotals.productsQty)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {formatTZS(empTotals.totalSales)}
                  </p>
                </div>
              </div>

              {/* 2A: Daily Cash & Credit Sales by Seller */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70">
                  <h2 className="text-xs font-extrabold text-slate-900">
                    {t('Cash & Credit Sales by Seller (Daily)')}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {t('Daily cash and credit sales performed by each Employee and Admin')}
                  </p>
                </div>
                <div className="table-region" tabIndex={0} role="region" aria-label={t('Cash & Credit Sales by Seller (Daily)')}>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <th className="py-3 px-4 text-left font-bold">{t('Date')}</th>
                        <th className="py-3 px-4 text-left font-bold">{t('Seller Name')}</th>
                        <th className="py-3 px-4 text-left font-bold">{t('Role')}</th>
                        <th className="py-3 px-4 text-center font-bold">{t('Sales Count')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Cash Sales')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Credit Sales')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Credit Paid')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Credit Remaining')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Total Sales')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {empDailyPg.pageItems.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-8 text-center text-slate-400">
                            {t('No employee or admin sales recorded in this period.')}
                          </td>
                        </tr>
                      ) : (
                        empDailyPg.pageItems.map((row, idx) => (
                          <tr key={`${row.sale_day}-${row.user_id}-${idx}`}>
                            <td className="py-3 px-4 font-semibold text-slate-700 whitespace-nowrap">
                              {formatDate(row.sale_day)}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-bold text-slate-900">{row.full_name}</p>
                              <p className="text-[10px] text-slate-400">{row.employee_code}</p>
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  String(row.role_name || '').toLowerCase().includes('admin') ||
                                  String(row.role_name || '').toLowerCase().includes('owner')
                                    ? 'bg-blue-100 text-blue-700'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {t(row.role_name)}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-center font-semibold">
                              {row.transactions_count}
                            </td>
                            <td className="py-3 px-4 text-right font-bold text-emerald-700 whitespace-nowrap">
                              {formatTZS(row.cash_sales)}
                            </td>
                            <td className="py-3 px-4 text-right font-semibold text-amber-700 whitespace-nowrap">
                              {formatTZS(row.credit_sales)}
                            </td>
                            <td className="py-3 px-4 text-right font-semibold text-emerald-600 whitespace-nowrap">
                              {formatTZS(row.credit_paid)}
                            </td>
                            <td className="py-3 px-4 text-right font-bold text-red-600 whitespace-nowrap">
                              {formatTZS(row.credit_remaining)}
                            </td>
                            <td className="py-3 px-4 text-right font-extrabold text-slate-900 whitespace-nowrap">
                              {formatTZS(row.total_sales)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    {empDaily.length > 0 && (
                      <tfoot>
                        <tr className="bg-slate-100/90 border-t-2 border-slate-300 font-extrabold text-slate-900">
                          <td className="py-3 px-4" colSpan={3}>{t('GRAND TOTAL')}</td>
                          <td className="py-3 px-4 text-center">{empTotals.transactions}</td>
                          <td className="py-3 px-4 text-right text-emerald-700 whitespace-nowrap">
                            {formatTZS(empTotals.cash)}
                          </td>
                          <td className="py-3 px-4 text-right text-amber-700 whitespace-nowrap">
                            {formatTZS(empTotals.credit)}
                          </td>
                          <td className="py-3 px-4 text-right text-emerald-600 whitespace-nowrap">
                            {formatTZS(empTotals.creditPaid)}
                          </td>
                          <td className="py-3 px-4 text-right text-red-600 whitespace-nowrap">
                            {formatTZS(empTotals.creditRemaining)}
                          </td>
                          <td className="py-3 px-4 text-right text-blue-700 whitespace-nowrap">
                            {formatTZS(empTotals.totalSales)}
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
                <Pagination {...empDailyPg.paginationProps} />
              </div>

              {/* 2B: Products Sold by Employee & Admin (Daily) */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70">
                  <h2 className="text-xs font-extrabold text-slate-900">
                    {t('Products Sold by Employee & Admin (Daily)')}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {t('Exact products sold each day by every staff member including Admin')}
                  </p>
                </div>
                <div className="table-region" tabIndex={0} role="region" aria-label={t('Products Sold by Employee & Admin (Daily)')}>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <th className="py-3 px-4 text-left font-bold">{t('Date')}</th>
                        <th className="py-3 px-4 text-left font-bold">{t('Seller Name')}</th>
                        <th className="py-3 px-4 text-left font-bold">{t('Role')}</th>
                        <th className="py-3 px-4 text-left font-bold">{t('Product')}</th>
                        <th className="py-3 px-4 text-left font-bold">{t('Category')}</th>
                        <th className="py-3 px-4 text-center font-bold">{t('Sale Type')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Qty Sold')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Total Amount')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {empProductsPg.pageItems.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-8 text-center text-slate-400">
                            {t('No products sold by sellers in this period.')}
                          </td>
                        </tr>
                      ) : (
                        empProductsPg.pageItems.map((row, idx) => (
                          <tr key={`${row.sale_day}-${row.user_id}-${row.product_id}-${row.sale_type}-${idx}`}>
                            <td className="py-3 px-4 font-semibold text-slate-700 whitespace-nowrap">
                              {formatDate(row.sale_day)}
                            </td>
                            <td className="py-3 px-4 font-bold text-slate-900">
                              {row.full_name}
                            </td>
                            <td className="py-3 px-4 text-slate-500">{t(row.role_name)}</td>
                            <td className="py-3 px-4">
                              <p className="font-bold text-slate-900">{row.product_name}</p>
                              <p className="text-[10px] text-slate-400">{row.sku}</p>
                            </td>
                            <td className="py-3 px-4 text-slate-500">{t(row.category_name)}</td>
                            <td className="py-3 px-4 text-center">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  row.sale_type === 'cash'
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {row.sale_type === 'cash' ? t('Cash') : t('Credit')}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right font-semibold whitespace-nowrap">
                              {formatQtyWithUnit(row.qty_sold, row.unit)}
                            </td>
                            <td className="py-3 px-4 text-right font-bold text-slate-900 whitespace-nowrap">
                              {formatTZS(row.total_amount)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    {empProducts.length > 0 && (
                      <tfoot>
                        <tr className="bg-slate-100/90 border-t-2 border-slate-300 font-extrabold text-slate-900">
                          <td className="py-3 px-4" colSpan={6}>{t('GRAND TOTAL')}</td>
                          <td className="py-3 px-4 text-right">{formatQtyNumber(empTotals.productsQty)}</td>
                          <td className="py-3 px-4 text-right text-blue-700 whitespace-nowrap">
                            {formatTZS(empTotals.productsAmount)}
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
                <Pagination {...empProductsPg.paginationProps} />
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3: EXPENSES REPORT (DAILY TOTALS + CUMULATIVE + DETAILS)   */}
          {/* ============================================================== */}
          {tab === 'expenses' && (
            <div className="space-y-5">
              {/* Tab-Specific KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-2xl border border-amber-200 p-4">
                  <p className="text-xs text-slate-500">
                    {t('Total Expenses up to {date}', { date: endDate })}
                  </p>
                  <p className="text-lg font-extrabold text-amber-700 mt-1">
                    {formatTZS(expTotals.grand_total)}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">{t('Expense Days')}</p>
                  <p className="text-lg font-extrabold text-slate-900 mt-1">
                    {expTotals.days_count}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">{t('Total Expense Entries')}</p>
                  <p className="text-lg font-extrabold text-slate-900 mt-1">
                    {expTotals.entries_count}
                  </p>
                </div>
              </div>

              {/* 3A: Daily Expense Totals + Running Cumulative Total */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 bg-amber-50/50">
                  <h2 className="text-xs font-extrabold text-amber-900">
                    {t('Daily Expense Totals up to Report Date')}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {t('Daily total spending and running cumulative total through {date}', { date: endDate })}
                  </p>
                </div>
                <div className="table-region" tabIndex={0} role="region" aria-label={t('Daily Expense Totals up to Report Date')}>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <th className="py-3 px-4 text-left font-bold">{t('Date')}</th>
                        <th className="py-3 px-4 text-center font-bold">{t('Entries Count')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Daily Total')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Cumulative Total')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {expDailyPg.pageItems.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-8 text-center text-slate-400">
                            {t('No operating expenses recorded in this period.')}
                          </td>
                        </tr>
                      ) : (
                        expDailyPg.pageItems.map((row) => (
                          <tr key={row.expense_date}>
                            <td className="py-3 px-4 font-bold text-slate-900 whitespace-nowrap">
                              {formatDate(row.expense_date)}
                            </td>
                            <td className="py-3 px-4 text-center font-semibold">
                              {row.entries_count}
                            </td>
                            <td className="py-3 px-4 text-right font-bold text-amber-700 whitespace-nowrap">
                              {formatTZS(row.day_total)}
                            </td>
                            <td className="py-3 px-4 text-right font-extrabold text-slate-900 whitespace-nowrap">
                              {formatTZS(row.running_total)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    {expDaily.length > 0 && (
                      <tfoot>
                        <tr className="bg-slate-100/90 border-t-2 border-slate-300 font-extrabold text-slate-900">
                          <td className="py-3 px-4">{t('GRAND TOTAL')}</td>
                          <td className="py-3 px-4 text-center">{expTotals.entries_count}</td>
                          <td className="py-3 px-4 text-right text-amber-700 whitespace-nowrap">
                            {formatTZS(expTotals.grand_total)}
                          </td>
                          <td className="py-3 px-4 text-right text-slate-900 whitespace-nowrap">
                            {formatTZS(expTotals.grand_total)}
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
                <Pagination {...expDailyPg.paginationProps} />
              </div>

              {/* 3B: All Operating Expenses Detailed by Day */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70">
                  <h2 className="text-xs font-extrabold text-slate-900">
                    {t('Detailed Operating Expenses by Day')}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {t('Complete record of every operating expense including category, description, payment method, and staff member')}
                  </p>
                </div>
                <div className="table-region" tabIndex={0} role="region" aria-label={t('Detailed Operating Expenses by Day')}>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <th className="py-3 px-4 text-left font-bold">{t('Date')}</th>
                        <th className="py-3 px-4 text-left font-bold">{t('Ref #')}</th>
                        <th className="py-3 px-4 text-left font-bold">{t('Expense Title')}</th>
                        <th className="py-3 px-4 text-left font-bold">{t('Category')}</th>
                        <th className="py-3 px-4 text-left font-bold">{t('Description')}</th>
                        <th className="py-3 px-4 text-left font-bold">{t('Payment Method')}</th>
                        <th className="py-3 px-4 text-left font-bold">{t('Recorded By')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Amount')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {expEntriesPg.pageItems.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-8 text-center text-slate-400">
                            {t('No operating expenses recorded in this period.')}
                          </td>
                        </tr>
                      ) : (
                        expEntriesPg.pageItems.map((exp) => (
                          <tr key={exp.id}>
                            <td className="py-3 px-4 font-semibold text-slate-700 whitespace-nowrap">
                              {formatDate(exp.expense_date)}
                            </td>
                            <td className="py-3 px-4 font-mono text-[11px] font-bold text-slate-600 whitespace-nowrap">
                              {exp.reference_number}
                            </td>
                            <td className="py-3 px-4 font-bold text-slate-900">{exp.title}</td>
                            <td className="py-3 px-4 text-slate-600">{t(exp.category)}</td>
                            <td className="py-3 px-4 text-slate-500 max-w-xs">
                              {exp.description || '—'}
                            </td>
                            <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                              {t(exp.payment_method)}
                            </td>
                            <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                              {exp.recorded_by_name}
                            </td>
                            <td className="py-3 px-4 text-right font-extrabold text-amber-700 whitespace-nowrap">
                              {formatTZS(exp.amount)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    {expEntries.length > 0 && (
                      <tfoot>
                        <tr className="bg-slate-100/90 border-t-2 border-slate-300 font-extrabold text-slate-900">
                          <td className="py-3 px-4" colSpan={7}>{t('GRAND TOTAL')}</td>
                          <td className="py-3 px-4 text-right text-amber-700 whitespace-nowrap">
                            {formatTZS(expTotals.grand_total)}
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
                <Pagination {...expEntriesPg.paginationProps} />
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 4: INVENTORY & VALUATION (STRICTLY ADMIN ONLY)             */}
          {/* ============================================================== */}
          {tab === 'inventory' && canSeeInventoryValuation && (
            <div className="space-y-5">
              {/* Tab-Specific KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">{t('Total Units in Warehouse')}</p>
                  <p className="text-lg font-extrabold text-blue-600 mt-1">
                    {formatQtyNumber(invTotals.total_units_in_warehouse)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {t('{count} active product(s)', { count: invTotals.total_products || 0 })}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">{t('Total Units Sold')}</p>
                  <p className="text-lg font-extrabold text-emerald-600 mt-1">
                    {formatQtyNumber(invTotals.total_sold_all_time)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {t('{qty} sold in selected period', { qty: formatQtyNumber(invTotals.total_sold_in_period) })}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">{t('Warehouse Cost Value')}</p>
                  <p className="text-lg font-extrabold text-slate-900 mt-1">
                    {formatTZS(invTotals.total_cost_value)}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">{t('Warehouse Retail Value')}</p>
                  <p className="text-lg font-extrabold text-emerald-700 mt-1">
                    {formatTZS(invTotals.total_retail_value)}
                  </p>
                </div>
              </div>

              {/* 4A: Warehouse Stock & Valuation per Product */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70">
                  <h2 className="text-xs font-extrabold text-slate-900">
                    {t('Warehouse Stock & Valuation per Product')}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {t('Remaining stock quantity, total warehouse value per product, and sold units')}
                  </p>
                </div>
                <div className="table-region" tabIndex={0} role="region" aria-label={t('Warehouse Stock & Valuation per Product')}>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <th className="py-3 px-4 text-left font-bold">{t('Product')}</th>
                        <th className="py-3 px-4 text-left font-bold">{t('Category')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Sold (Period)')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Total Sold')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Remaining in Stock')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Unit Cost')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Stock Cost Value')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Stock Retail Value')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {invItemsPg.pageItems.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-8 text-center text-slate-400">
                            {t('No active inventory products found.')}
                          </td>
                        </tr>
                      ) : (
                        invItemsPg.pageItems.map((item) => (
                          <tr key={item.id}>
                            <td className="py-3 px-4">
                              <p className="font-bold text-slate-900">{item.name}</p>
                              <p className="text-[10px] text-slate-400">{item.sku}</p>
                            </td>
                            <td className="py-3 px-4 text-slate-500">{t(item.category_name)}</td>
                            <td className="py-3 px-4 text-right font-semibold whitespace-nowrap">
                              {formatQtyWithUnit(item.sold_in_period, item.unit)}
                            </td>
                            <td className="py-3 px-4 text-right font-semibold text-blue-700 whitespace-nowrap">
                              {formatQtyWithUnit(item.total_sold_all_time, item.unit)}
                            </td>
                            <td className="py-3 px-4 text-right font-extrabold text-slate-900 whitespace-nowrap">
                              {formatQtyWithUnit(item.remaining_stock, item.unit)}
                            </td>
                            <td className="py-3 px-4 text-right text-slate-600 whitespace-nowrap">
                              {formatTZS(item.unit_cost)}
                            </td>
                            <td className="py-3 px-4 text-right font-bold text-slate-900 whitespace-nowrap">
                              {formatTZS(item.total_cost_value)}
                            </td>
                            <td className="py-3 px-4 text-right font-bold text-emerald-700 whitespace-nowrap">
                              {formatTZS(item.total_retail_value)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    {invItems.length > 0 && (
                      <tfoot>
                        <tr className="bg-slate-100/90 border-t-2 border-slate-300 font-extrabold text-slate-900">
                          <td className="py-3 px-4" colSpan={2}>
                            {t('GRAND TOTAL')} ({invTotals.total_products || invItems.length} {t('Products')})
                          </td>
                          <td className="py-3 px-4 text-right">
                            {formatQtyNumber(invTotals.total_sold_in_period)}
                          </td>
                          <td className="py-3 px-4 text-right text-blue-700">
                            {formatQtyNumber(invTotals.total_sold_all_time)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {formatQtyNumber(invTotals.total_units_in_warehouse)}
                          </td>
                          <td className="py-3 px-4 text-right">—</td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {formatTZS(invTotals.total_cost_value)}
                          </td>
                          <td className="py-3 px-4 text-right text-emerald-700 whitespace-nowrap">
                            {formatTZS(invTotals.total_retail_value)}
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
                <Pagination {...invItemsPg.paginationProps} />
              </div>

              {/* 4B: Sold vs Remaining Stock by Category */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70">
                  <h2 className="text-xs font-extrabold text-slate-900">
                    {t('Sold vs Remaining Stock by Category')}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {t('Quantity sold and remaining warehouse stock grouped by product category')}
                  </p>
                </div>
                <div className="table-region" tabIndex={0} role="region" aria-label={t('Sold vs Remaining Stock by Category')}>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <th className="py-3 px-4 text-left font-bold">{t('Category')}</th>
                        <th className="py-3 px-4 text-center font-bold">{t('Products')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Sold (Period)')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Total Sold')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Remaining in Stock')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Stock Cost Value')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Stock Retail Value')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {invCategoriesPg.pageItems.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-400">
                            {t('No category inventory data available.')}
                          </td>
                        </tr>
                      ) : (
                        invCategoriesPg.pageItems.map((cat) => (
                          <tr key={cat.category_id || cat.category_name}>
                            <td className="py-3 px-4 font-bold text-slate-900">
                              {t(cat.category_name)}
                            </td>
                            <td className="py-3 px-4 text-center font-semibold">
                              {cat.products_count}
                            </td>
                            <td className="py-3 px-4 text-right font-semibold">
                              {formatQtyNumber(cat.sold_in_period)}
                            </td>
                            <td className="py-3 px-4 text-right font-semibold text-blue-700">
                              {formatQtyNumber(cat.total_sold_all_time)}
                            </td>
                            <td className="py-3 px-4 text-right font-extrabold text-slate-900">
                              {formatQtyNumber(cat.remaining_stock)}
                            </td>
                            <td className="py-3 px-4 text-right font-bold text-slate-900 whitespace-nowrap">
                              {formatTZS(cat.total_cost_value)}
                            </td>
                            <td className="py-3 px-4 text-right font-bold text-emerald-700 whitespace-nowrap">
                              {formatTZS(cat.total_retail_value)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    {invCategories.length > 0 && (
                      <tfoot>
                        <tr className="bg-slate-100/90 border-t-2 border-slate-300 font-extrabold text-slate-900">
                          <td className="py-3 px-4">{t('GRAND TOTAL')}</td>
                          <td className="py-3 px-4 text-center">{invTotals.total_products || 0}</td>
                          <td className="py-3 px-4 text-right">
                            {formatQtyNumber(invTotals.total_sold_in_period)}
                          </td>
                          <td className="py-3 px-4 text-right text-blue-700">
                            {formatQtyNumber(invTotals.total_sold_all_time)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {formatQtyNumber(invTotals.total_units_in_warehouse)}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {formatTZS(invTotals.total_cost_value)}
                          </td>
                          <td className="py-3 px-4 text-right text-emerald-700 whitespace-nowrap">
                            {formatTZS(invTotals.total_retail_value)}
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
                <Pagination {...invCategoriesPg.paginationProps} />
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 5: PROFIT & LOSS (STRICTLY ADMIN ONLY)                     */}
          {/* ============================================================== */}
          {tab === 'finance' && canSeeProfitLoss && (
            <div className="space-y-5">
              {/* Tab-Specific KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-emerald-200 p-4">
                  <p className="text-xs text-slate-500">{t('Total Profit Across All Products')}</p>
                  <p className="text-lg font-extrabold text-emerald-600 mt-1">
                    {formatTZS(plTotals.total_product_profit)}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-red-200 p-4">
                  <p className="text-xs text-slate-500">{t('Total Loss Across All Products')}</p>
                  <p className="text-lg font-extrabold text-red-600 mt-1">
                    {formatTZS(plTotals.total_product_loss)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {t('Below-cost sales & damaged/missing stock')}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">{t('Operating Expenses')}</p>
                  <p className="text-lg font-extrabold text-amber-700 mt-1">
                    {formatTZS(plTotals.operating_expenses)}
                  </p>
                </div>
                <div
                  className={`rounded-2xl border p-4 ${
                    Number(plTotals.overall_net_profit_loss || 0) >= 0
                      ? 'bg-blue-50/70 border-blue-200'
                      : 'bg-red-50/70 border-red-200'
                  }`}
                >
                  <p className="text-xs text-slate-600 font-semibold">
                    {t('Overall Net Profit / Loss')}
                  </p>
                  <p
                    className={`text-lg font-extrabold mt-1 ${
                      Number(plTotals.overall_net_profit_loss || 0) >= 0
                        ? 'text-blue-700'
                        : 'text-red-700'
                    }`}
                  >
                    {formatTZS(plTotals.overall_net_profit_loss)}
                  </p>
                </div>
              </div>

              {/* 5A: Profit & Loss by Product */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70">
                  <h2 className="text-xs font-extrabold text-slate-900">
                    {t('Profit & Loss by Product')}
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {t('Profit and loss calculated per product including below-cost sales and damaged/missing stock')}
                  </p>
                </div>
                <div className="table-region" tabIndex={0} role="region" aria-label={t('Profit & Loss by Product')}>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <th className="py-3 px-4 text-left font-bold">{t('Product')}</th>
                        <th className="py-3 px-4 text-left font-bold">{t('Category')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Qty Sold')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Sales Revenue')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Cost / COGS')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Profit')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Loss')}</th>
                        <th className="py-3 px-4 text-right font-bold">{t('Net P&L')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {plProductsPg.pageItems.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-8 text-center text-slate-400">
                            {t('No product profit or loss recorded in this period.')}
                          </td>
                        </tr>
                      ) : (
                        plProductsPg.pageItems.map((row) => (
                          <tr key={row.product_id}>
                            <td className="py-3 px-4">
                              <p className="font-bold text-slate-900">{row.product_name}</p>
                              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                <span className="text-[10px] text-slate-400">{row.sku}</span>
                                {Number(row.lost_units || 0) > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold">
                                    {t('{qty} damaged/missing', { qty: formatQtyNumber(row.lost_units) })}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-slate-500">{t(row.category_name)}</td>
                            <td className="py-3 px-4 text-right font-semibold whitespace-nowrap">
                              {formatQtyWithUnit(row.qty_sold, row.unit)}
                            </td>
                            <td className="py-3 px-4 text-right font-semibold text-slate-800 whitespace-nowrap">
                              {formatTZS(row.revenue)}
                            </td>
                            <td className="py-3 px-4 text-right text-slate-600 whitespace-nowrap">
                              {formatTZS(row.cogs)}
                            </td>
                            <td className="py-3 px-4 text-right font-extrabold text-emerald-600 whitespace-nowrap">
                              {formatTZS(row.total_profit)}
                            </td>
                            <td
                              className={`py-3 px-4 text-right font-extrabold whitespace-nowrap ${
                                Number(row.total_loss || 0) > 0 ? 'text-red-600' : 'text-slate-400'
                              }`}
                            >
                              {formatTZS(row.total_loss)}
                            </td>
                            <td
                              className={`py-3 px-4 text-right font-extrabold whitespace-nowrap ${
                                Number(row.net_profit_loss || 0) >= 0
                                  ? 'text-emerald-700'
                                  : 'text-red-700'
                              }`}
                            >
                              {formatTZS(row.net_profit_loss)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    {plProducts.length > 0 && (
                      <tfoot>
                        <tr className="bg-slate-100/90 border-t-2 border-slate-300 font-extrabold text-slate-900">
                          <td className="py-3 px-4" colSpan={2}>{t('GRAND TOTAL')}</td>
                          <td className="py-3 px-4 text-right">{formatQtyNumber(plQtySum)}</td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {formatTZS(plRevenueSum)}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {formatTZS(plCogsSum)}
                          </td>
                          <td className="py-3 px-4 text-right text-emerald-700 whitespace-nowrap">
                            {formatTZS(plTotals.total_product_profit)}
                          </td>
                          <td className="py-3 px-4 text-right text-red-600 whitespace-nowrap">
                            {formatTZS(plTotals.total_product_loss)}
                          </td>
                          <td
                            className={`py-3 px-4 text-right whitespace-nowrap ${
                              Number(plTotals.total_product_profit || 0) -
                                Number(plTotals.total_product_loss || 0) >=
                              0
                                ? 'text-emerald-700'
                                : 'text-red-700'
                            }`}
                          >
                            {formatTZS(
                              Number(plTotals.total_product_profit || 0) -
                                Number(plTotals.total_product_loss || 0)
                            )}
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
                <Pagination {...plProductsPg.paginationProps} />
              </div>

              {/* 5B: Compact Overall Business P&L Summary */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2.5 text-xs sm:text-sm">
                <h2 className="text-sm font-extrabold text-slate-900 border-b border-slate-100 pb-2.5">
                  {t('Overall Business Profit & Loss Summary')}
                </h2>
                <div className="flex justify-between py-1.5 border-b border-slate-100 text-emerald-700">
                  <span className="font-semibold">{t('Total Profit Across All Products')}</span>
                  <span className="font-extrabold">+{formatTZS(plTotals.total_product_profit)}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100 text-red-600">
                  <span>{t('Less: Sales Margin Loss (Sold Below Cost)')}</span>
                  <span className="font-bold">-{formatTZS(plTotals.total_sales_loss)}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100 text-red-600">
                  <span>{t('Less: Stock Loss (Damaged / Missing / Lost Stock)')}</span>
                  <span className="font-bold">-{formatTZS(plTotals.total_stock_loss)}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100 text-amber-800">
                  <span>{t('Less: Operating Expenses (Total in Period)')}</span>
                  <span className="font-bold">-{formatTZS(plTotals.operating_expenses)}</span>
                </div>
                <div
                  className={`flex justify-between py-3 px-4 rounded-xl text-sm sm:text-base font-extrabold text-white ${
                    Number(plTotals.overall_net_profit_loss || 0) >= 0
                      ? 'bg-blue-600'
                      : 'bg-red-600'
                  }`}
                >
                  <span>{t('Overall Net Profit / Loss')}</span>
                  <span>{formatTZS(plTotals.overall_net_profit_loss)}</span>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ============================================================================
// SCREEN 23: EMPLOYEES, GRANULAR PERMISSIONS & AUDIT LOGS
// ============================================================================
export function EmployeesPermissionsScreen({ currentUser, onUserUpdated }) {
  const { t } = useLanguage();
  const [employees, setEmployees] = useState([]);
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [tab, setTab] = useState('employees');
  const [selectedEmp, setSelectedEmp] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [credentialsEmp, setCredentialsEmp] = useState(null);
  const [credUsernameInput, setCredUsernameInput] = useState('');
  const [credPasswordInput, setCredPasswordInput] = useState('');
  const [showCredPassword, setShowCredPassword] = useState(true);
  const [savingCreds, setSavingCreds] = useState(false);
  const [credError, setCredError] = useState('');
  const [newEmp, setNewEmp] = useState({
    full_name: '',
    username: '',
    email: '',
    phone: '',
    password: 'staff123',
    role_ids: [],
    max_discount_percent: 5,
  });
  const [message, setMessage] = useState(null);

  const loadData = async () => {
    const [empRes, audRes] = await Promise.all([
      apiRequest('/employees'),
      apiRequest('/audit-logs'),
    ]);
    const empList = empRes.employees || [];
    const roleList = empRes.roles || [];
    setEmployees(empList);
    setRoles(roleList);
    setPermissions(empRes.permissions || []);
    setAuditLogs(audRes.audit_logs || []);

    // Default new employee role to unified 'employee' role
    if (roleList.length > 0 && newEmp.role_ids.length === 0) {
      const defaultRole = roleList.find((r) => r.slug === 'employee') || roleList[0];
      setNewEmp((prev) => ({ ...prev, role_ids: [defaultRole.id] }));
    }

    if (selectedEmp) {
      const updated = empList.find((e) => e.id === selectedEmp.id);
      if (updated) setSelectedEmp(updated);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const employeesPg = usePagination(employees, 5);
  const auditLogsPg = usePagination(auditLogs, 5);

  const handleCreateEmployee = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/employees', {
        method: 'POST',
        body: JSON.stringify(newEmp),
      });
      setMessage({ type: 'success', text: res.message });
      setShowAdd(false);
      const defaultRole = roles.find((r) => r.slug === 'employee') || roles[0];
      setNewEmp({
        full_name: '',
        username: '',
        email: '',
        phone: '',
        password: 'staff123',
        role_ids: defaultRole ? [defaultRole.id] : [],
        max_discount_percent: 5,
      });
      loadData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const handleDeleteEmployee = async (emp) => {
    if (
      !window.confirm(
        t('Are you sure you want to delete employee @{username} ({fullName})?', {
          username: emp.username,
          fullName: emp.full_name,
        })
      )
    ) {
      return;
    }
    try {
      const res = await apiRequest(`/employees/${emp.id}`, {
        method: 'DELETE',
      });
      setMessage({ type: 'success', text: res.message });
      if (selectedEmp && selectedEmp.id === emp.id) {
        setSelectedEmp(null);
      }
      loadData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const openCredentialsModal = (emp) => {
    setCredentialsEmp(emp);
    setCredUsernameInput(emp.username || '');
    setCredPasswordInput('');
    setShowCredPassword(true);
    setCredError('');
  };

  const handleSaveCredentials = async (e) => {
    e.preventDefault();
    if (!credentialsEmp) return;
    setCredError('');

    const trimmedUsername = credUsernameInput.trim();
    const trimmedPassword = credPasswordInput.trim();
    const usernameChanged = trimmedUsername !== (credentialsEmp.username || '');
    const passwordChanged = trimmedPassword !== '';

    if (trimmedUsername.length < 3 || /\s/.test(trimmedUsername)) {
      setCredError(t('Username must be at least 3 characters with no spaces.'));
      return;
    }
    if (!usernameChanged && !passwordChanged) {
      setCredError(t('Please enter a new username or a new password (minimum 6 characters).'));
      return;
    }
    if (passwordChanged && trimmedPassword.length < 6) {
      setCredError(t('New password must be at least 6 characters long.'));
      return;
    }

    setSavingCreds(true);
    try {
      const res = await apiRequest(`/employees/${credentialsEmp.id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({
          username: trimmedUsername,
          password: trimmedPassword,
        }),
      });
      setMessage({ type: 'success', text: res.message });
      if (res.employee && currentUser && Number(res.employee.id) === Number(currentUser.id)) {
        onUserUpdated?.(res.employee);
      }
      setCredentialsEmp(null);
      setCredUsernameInput('');
      setCredPasswordInput('');
      loadData();
    } catch (err) {
      setCredError(t(err.message));
    } finally {
      setSavingCreds(false);
    }
  };

  const handleTogglePermissionOverride = async (emp, permSlug) => {
    const currentlyHas = (emp.permissions || []).includes(permSlug);
    const nextOverrides = { ...(emp.permission_overrides || {}), [permSlug]: !currentlyHas };
    try {
      const res = await apiRequest(`/employees/${emp.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          permission_overrides: nextOverrides,
          reason: `Toggled permission ${permSlug}`,
        }),
      });
      setMessage({ type: 'success', text: res.message });
      setSelectedEmp(res.employee);
      loadData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">
            {t('Employees, Roles & Access Control (RBAC)')}
          </h1>
          <p className="text-xs text-slate-500">
            {t('Register new staff, edit usernames & reset passwords, delete accounts, and configure employee permissions')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm"
        >
          {showAdd ? t('Close Form') : t('+ Add Employee')}
        </button>
      </div>

      {message && (
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs font-semibold text-blue-800 flex items-center justify-between">
          <span>{t(message.text)}</span>
          <button type="button" onClick={() => setMessage(null)} className="underline text-[11px]">
            {t('Dismiss')}
          </button>
        </div>
      )}

      {/* Edit Username & Reset Password Modal */}
      {credentialsEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {t('Edit Username & Reset Password')}
                  </h3>
                  <p className="text-xs text-slate-500">
                    @{credentialsEmp.username} · {credentialsEmp.full_name} ({credentialsEmp.employee_code})
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label={t('Close')}
                onClick={() => setCredentialsEmp(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {credError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {credError}
              </div>
            )}

            <form onSubmit={handleSaveCredentials} className="space-y-4">
              <div>
                <label htmlFor="emp-edit-username" className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('Login Username')} <span className="text-red-500">*</span>
                </label>
                <input
                  id="emp-edit-username"
                  type="text"
                  required
                  minLength={3}
                  value={credUsernameInput}
                  onChange={(e) => setCredUsernameInput(e.target.value)}
                  placeholder={t('Enter login username')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold"
                />
              </div>

              <div>
                <label htmlFor="emp-edit-password" className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('New Password (Optional — minimum 6 characters)')}
                </label>
                <div className="relative">
                  <input
                    id="emp-edit-password"
                    type={showCredPassword ? 'text' : 'password'}
                    value={credPasswordInput}
                    onChange={(e) => setCredPasswordInput(e.target.value)}
                    placeholder={t('Leave blank to keep current password')}
                    className="w-full pl-3.5 pr-9 py-2.5 rounded-xl border border-slate-300 text-xs font-mono"
                  />
                  <button
                    type="button"
                    aria-label={showCredPassword ? t('Hide password') : t('Show password')}
                    onClick={() => setShowCredPassword((v) => !v)}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    {showCredPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  {t('Update username only, reset password only, or save both at once. Resetting the password signs out the account on other devices.')}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setCredPasswordInput('Kampango' + Math.floor(1000 + Math.random() * 9000));
                    setShowCredPassword(true);
                  }}
                  className="text-xs text-blue-600 font-bold hover:underline"
                >
                  {t('Generate Password')}
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setCredentialsEmp(null)}
                    className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {t('Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={savingCreds}
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-bold"
                  >
                    {savingCreds ? t('Saving...') : t('Save Credentials')}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAdd && (
        <form
          onSubmit={handleCreateEmployee}
          className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-3 gap-4"
        >
          <input
            type="text"
            required
            placeholder={t('Full Name *')}
            value={newEmp.full_name}
            onChange={(e) => setNewEmp({ ...newEmp, full_name: e.target.value })}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
          <input
            type="text"
            required
            placeholder={t('Unique Username *')}
            value={newEmp.username}
            onChange={(e) => setNewEmp({ ...newEmp, username: e.target.value })}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
          <input
            type="password"
            required
            placeholder={t('Initial Password *')}
            value={newEmp.password}
            onChange={(e) => setNewEmp({ ...newEmp, password: e.target.value })}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
          <input
            type="tel"
            placeholder={t('Phone (e.g. +255 7XX XXX XXX)')}
            value={newEmp.phone}
            onChange={(e) => setNewEmp({ ...newEmp, phone: e.target.value })}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
          <input
            type="email"
            placeholder={t('Email (optional)')}
            value={newEmp.email}
            onChange={(e) => setNewEmp({ ...newEmp, email: e.target.value })}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
          <select
            value={newEmp.role_ids[0] || ''}
            onChange={(e) => setNewEmp({ ...newEmp, role_ids: [Number(e.target.value)] })}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
          >
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {t(r.name)}
              </option>
            ))}
          </select>
          <input
            type="number"
            min="0"
            max="100"
            placeholder={t('Max Discount % (e.g. 5)')}
            value={newEmp.max_discount_percent}
            onChange={(e) => setNewEmp({ ...newEmp, max_discount_percent: e.target.value })}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm"
            >
              {t('Register Employee')}
            </button>
          </div>
        </form>
      )}

      <div className="flex gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab('employees')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 ${
            tab === 'employees' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500'
          }`}
        >
          {t('Employees & Permissions ({count})', { count: employees.length })}
        </button>
        <button
          type="button"
          onClick={() => setTab('audit')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 ${
            tab === 'audit' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500'
          }`}
        >
          {t('Security Audit Logs ({count})', { count: auditLogs.length })}
        </button>
      </div>

      {tab === 'employees' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="table-region" tabIndex={0} role="region" aria-label={t('Employees list')}>
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <th className="py-3 px-4 text-left font-bold">{t('Employee')}</th>
                  <th className="py-3 px-4 text-left font-bold">{t('Role')}</th>
                  <th className="py-3 px-4 text-right font-bold">{t('Sales Total')}</th>
                  <th className="py-3 px-4 text-center font-bold">{t('Status')}</th>
                  <th className="py-3 px-4 text-center font-bold">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employeesPg.pageItems.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900">{emp.full_name}</p>
                      <p className="text-[11px] text-slate-400">
                        @{emp.username} · {emp.employee_code}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-semibold text-blue-700">{t(emp.primary_role)}</td>
                    <td className="py-3 px-4 text-right font-bold">
                      {formatTZS(emp.sales_total)} ({emp.sales_count})
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        emp.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {t(emp.status)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedEmp(emp)}
                          title={t('Configure Permissions')}
                          className="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[11px]"
                        >
                          {t('Perms ({count})', { count: emp.permissions.length })}
                        </button>
                        <button
                          type="button"
                          onClick={() => openCredentialsModal(emp)}
                          title={t('Edit Username & Reset Password')}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 font-bold text-[11px] transition"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">{t('Credentials')}</span>
                        </button>
                        {!(emp.role_slugs || []).includes('owner') && (
                          <button
                            type="button"
                            onClick={() => handleDeleteEmployee(emp)}
                            title={t('Delete Employee')}
                            className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
            <Pagination {...employeesPg.paginationProps} />
          </div>

          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5">
            {selectedEmp ? (
              <div className="space-y-3">
                <h2 className="text-sm font-extrabold text-slate-900">
                  {t('Granular Permissions: {name}', { name: selectedEmp.full_name })}
                </h2>
                <p className="text-[11px] text-slate-500">
                  {t('Toggle individual permissions on or off for this employee (SRS Section 2.4).')}
                </p>
                <div className="max-h-96 overflow-y-auto space-y-1.5 pr-1">
                  {permissions.map((p) => {
                    const granted = (selectedEmp.permissions || []).includes(p.slug);
                    const isOwner = (selectedEmp.role_slugs || []).includes('owner');
                    return (
                      <label
                        key={p.id}
                        className="flex items-center justify-between p-2 rounded-xl border border-slate-100 hover:bg-slate-50 text-xs cursor-pointer"
                      >
                        <div>
                          <p className="font-bold text-slate-800">{t(p.name)}</p>
                          <p className="text-[10px] text-slate-400">
                            {t(p.module)} · {p.slug}
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          disabled={isOwner}
                          checked={granted}
                          onChange={() => handleTogglePermissionOverride(selectedEmp, p.slug)}
                          className="rounded text-blue-600 accent-blue-600"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-slate-400">
                {t('Select an employee on the left to inspect or customize their individual permissions.')}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="table-region" tabIndex={0} role="region" aria-label={t('Security audit logs')}>
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <th className="py-3 px-4 text-left font-bold">{t('Timestamp')}</th>
                <th className="py-3 px-4 text-left font-bold">{t('Employee')}</th>
                <th className="py-3 px-4 text-left font-bold">{t('Action')}</th>
                <th className="py-3 px-4 text-left font-bold">{t('Entity')}</th>
                <th className="py-3 px-4 text-left font-bold">{t('Reason & Details')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogsPg.pageItems.map((log) => (
                <tr key={log.id}>
                  <td className="py-3 px-4 text-slate-500">{formatDate(log.created_at, true)}</td>
                  <td className="py-3 px-4 font-bold text-slate-800">
                    {log.user_name || t('System')}
                  </td>
                  <td className="py-3 px-4 font-bold text-blue-600">{t(log.action)}</td>
                  <td className="py-3 px-4">
                    {t(log.entity_type)} #{log.entity_id}
                  </td>
                  <td className="py-3 px-4 text-slate-600">{t(log.reason)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <Pagination {...auditLogsPg.paginationProps} />
        </div>
      )}
    </div>
  );
}

// ============================================================================
// SCREEN 24: SYSTEM SETTINGS, ADMIN ACCOUNT, BACKUP & OFFLINE SYNC
// ============================================================================
export function SettingsScreen({
  user,
  settings: initialSettings,
  initialTab = 'general',
  onSettingsUpdated,
  onUserUpdated,
  onQueueUpdated,
}) {
  const { t } = useLanguage();
  const isAdmin = (user?.role_slugs || []).includes('owner');
  const canManageShopSettings = hasPermission(user, 'settings.manage');
  const normalizeTab = (requested) => {
    const normalized = requested === 'admin_account' ? 'account' : requested || 'general';
    return canManageShopSettings ? normalized : 'account';
  };
  const [form, setForm] = useState(initialSettings || {});
  const [tab, setTab] = useState(() => normalizeTab(initialTab));
  const [queue, setQueue] = useState([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  // Account Settings State (Admin & Employee)
  const [accountProfile, setAccountProfile] = useState({
    full_name: user?.full_name || '',
    username: user?.username || '',
    email: user?.email || '',
    phone: user?.phone || '',
  });
  const [accountMeta, setAccountMeta] = useState(user || null);
  const [sessions, setSessions] = useState([]);
  const [savingAccount, setSavingAccount] = useState(false);
  const [pwForm, setPwForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
    revoke_other_sessions: true,
  });
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [revokingSessions, setRevokingSessions] = useState(false);

  useEffect(() => {
    setTab(normalizeTab(initialTab));
  }, [initialTab, canManageShopSettings]);

  const loadSettingsAndQueue = async () => {
    if (canManageShopSettings) {
      try {
        const res = await apiRequest('/settings');
        if (res.settings) setForm(res.settings);
      } catch {
        // offline fallback
      }
      const q = await getOfflineQueue();
      setQueue(q);
    }

    try {
      const accRes = await apiRequest('/auth/account');
      if (accRes.user) {
        setAccountMeta(accRes.user);
        setAccountProfile({
          full_name: accRes.user.full_name || '',
          username: accRes.user.username || '',
          email: accRes.user.email || '',
          phone: accRes.user.phone || '',
        });
      }
      setSessions(accRes.sessions || []);
    } catch {
      // offline fallback
    }
  };

  useEffect(() => {
    loadSettingsAndQueue();
  }, [user?.id, canManageShopSettings]);

  const queuePg = usePagination(queue, 5);
  const sessionsPg = usePagination(sessions, 5);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await apiRequest('/settings', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      setForm(res.settings);
      onSettingsUpdated?.(res.settings);
      setMessage({ type: 'success', text: res.message });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAdminProfile = async (e) => {
    e.preventDefault();
    setSavingAccount(true);
    setMessage(null);
    try {
      const res = await apiRequest('/auth/account', {
        method: 'PUT',
        body: JSON.stringify(accountProfile),
      });
      if (res.user) {
        setAccountMeta(res.user);
        setAccountProfile({
          full_name: res.user.full_name || '',
          username: res.user.username || '',
          email: res.user.email || '',
          phone: res.user.phone || '',
        });
        onUserUpdated?.(res.user);
      }
      setMessage({ type: 'success', text: res.message });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSavingAccount(false);
    }
  };

  const handleChangeAdminPassword = async (e) => {
    e.preventDefault();
    setMessage(null);
    if (pwForm.new_password.length < 6) {
      setMessage({ type: 'error', text: 'New password must be at least 6 characters long.' });
      return;
    }
    if (pwForm.new_password !== pwForm.confirm_password) {
      setMessage({ type: 'error', text: 'New password and confirmation do not match.' });
      return;
    }
    setSavingPassword(true);
    try {
      const res = await apiRequest('/auth/account/password', {
        method: 'POST',
        body: JSON.stringify(pwForm),
      });
      setPwForm({
        current_password: '',
        new_password: '',
        confirm_password: '',
        revoke_other_sessions: true,
      });
      setMessage({ type: 'success', text: res.message });
      loadSettingsAndQueue();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRevokeOtherSessions = async () => {
    setRevokingSessions(true);
    setMessage(null);
    try {
      const res = await apiRequest('/auth/account/revoke-sessions', { method: 'POST' });
      setMessage({ type: 'success', text: res.message });
      loadSettingsAndQueue();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setRevokingSessions(false);
    }
  };

  const handleBackupExport = async () => {
    try {
      const res = await apiRequest('/settings/backup', { method: 'POST' });
      const blob = new Blob([JSON.stringify(res.backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kampango_backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setMessage({ type: 'success', text: res.message });
      loadSettingsAndQueue();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  const handleManualSync = async () => {
    try {
      const res = await synchronizeOfflineQueue();
      await loadSettingsAndQueue();
      onQueueUpdated?.();
      setMessage({
        type: 'success',
        key: 'Synchronized {count} pending offline transaction(s) with server.',
        params: { count: res.synced },
      });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">
          {canManageShopSettings && tab !== 'account'
            ? t('System Settings & Backup')
            : isAdmin
              ? t('Admin Account Settings')
              : t('My Account Settings')}
        </h1>
        <p className="text-xs text-slate-500">
          {canManageShopSettings && tab !== 'account'
            ? t('Shop profile, TZS currency, credit/discount policies, offline synchronization, and database backup')
            : t('Manage your login username, profile details, password, and active login sessions')}
        </p>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold ${
            message.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {t(message.key || message.text, message.params)}
        </div>
      )}

      {/* Vertical Tab Layout for Admin / Focused Account Card for Employee */}
      <div className={canManageShopSettings ? 'grid grid-cols-1 md:grid-cols-12 gap-6 items-start' : 'max-w-4xl'}>
        {canManageShopSettings && (
          <div className="md:col-span-3 bg-white rounded-2xl border border-slate-200 p-2 space-y-1">
            {[
              { id: 'account', label: isAdmin ? t('Admin Account Settings') : t('My Account Settings') },
              { id: 'general', label: t('General & Shop Info') },
              { id: 'policies', label: t('Credit & Discount Rules') },
              { id: 'sync', label: t('Offline Sync Queue ({count})', { count: queue.length }) },
              { id: 'backup', label: t('Backup & Recovery') },
            ].map((tabItem) => (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => {
                  setTab(tabItem.id);
                  setMessage(null);
                }}
                className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${
                  tab === tabItem.id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {tabItem.label}
              </button>
            ))}
          </div>
        )}

        <div className={`${canManageShopSettings ? 'md:col-span-9' : ''} bg-white rounded-2xl border border-slate-200 p-6 shadow-sm`}>
          {tab === 'account' && (
            <div className="space-y-6">
              {/* Profile Summary Banner */}
              <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-extrabold text-base shadow-sm shrink-0">
                    {(accountProfile.full_name || 'US').slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-extrabold text-slate-900">
                        {accountMeta?.full_name || accountProfile.full_name}
                      </h2>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-100 text-blue-700">
                        {t(accountMeta?.primary_role || user?.primary_role || (isAdmin ? 'Admin' : 'Employee'))}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      @{accountMeta?.username || accountProfile.username} · {accountMeta?.employee_code || user?.employee_code || 'EMP'}
                      {accountMeta?.last_login_at
                        ? ` · ${t('Last login:')} ${formatDate(accountMeta.last_login_at, true)}`
                        : ''}
                    </p>
                  </div>
                </div>
                <div className="text-right text-xs">
                  <p className="text-slate-500">{t('Active Sessions')}</p>
                  <p className="font-extrabold text-slate-900">
                    {t('{count} device(s)', { count: sessions.length || 1 })}
                  </p>
                </div>
              </div>

              {/* Section 1: Profile & Login Username */}
              <form onSubmit={handleSaveAdminProfile} className="space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                  <UserCog className="w-4 h-4 text-blue-600" />
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {isAdmin ? t('Admin Profile & Login Identity') : t('My Profile & Login Username')}
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="account-full-name" className="block text-xs font-bold text-slate-700 mb-1">
                      {t('Full Name')} <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="account-full-name"
                      type="text"
                      required
                      value={accountProfile.full_name}
                      onChange={(e) => setAccountProfile({ ...accountProfile, full_name: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="account-username" className="block text-xs font-bold text-slate-700 mb-1">
                      {t('Login Username')} <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="account-username"
                      type="text"
                      required
                      minLength={3}
                      value={accountProfile.username}
                      onChange={(e) => setAccountProfile({ ...accountProfile, username: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label htmlFor="account-email" className="block text-xs font-bold text-slate-700 mb-1">
                      {t('Email')}
                    </label>
                    <input
                      id="account-email"
                      type="email"
                      value={accountProfile.email}
                      onChange={(e) => setAccountProfile({ ...accountProfile, email: e.target.value })}
                      placeholder={t('admin@example.com')}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="account-phone" className="block text-xs font-bold text-slate-700 mb-1">
                      {t('Phone')}
                    </label>
                    <input
                      id="account-phone"
                      type="tel"
                      value={accountProfile.phone}
                      onChange={(e) => setAccountProfile({ ...accountProfile, phone: e.target.value })}
                      placeholder="+255 7..."
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={savingAccount}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-extrabold shadow-sm"
                >
                  {savingAccount ? t('Saving...') : t('Save Account Profile')}
                </button>
              </form>

              {/* Section 2: Change Password */}
              <form onSubmit={handleChangeAdminPassword} className="space-y-4 pt-5 border-t border-slate-200">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                  <Lock className="w-4 h-4 text-amber-600" />
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {isAdmin ? t('Change Admin Password') : t('Change My Password')}
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="account-cur-pw" className="block text-xs font-bold text-slate-700 mb-1">
                      {t('Current Password')} <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="account-cur-pw"
                        type={showCurrentPw ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={pwForm.current_password}
                        onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
                        placeholder={t('Enter current password')}
                        className="w-full pl-3.5 pr-9 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                      <button
                        type="button"
                        aria-label={showCurrentPw ? t('Hide password') : t('Show password')}
                        onClick={() => setShowCurrentPw((v) => !v)}
                        className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                      >
                        {showCurrentPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="account-new-pw" className="block text-xs font-bold text-slate-700 mb-1">
                      {t('New Password')} <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="account-new-pw"
                        type={showNewPw ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={pwForm.new_password}
                        onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
                        placeholder={t('Minimum 6 characters')}
                        className="w-full pl-3.5 pr-9 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                      <button
                        type="button"
                        aria-label={showNewPw ? t('Hide password') : t('Show password')}
                        onClick={() => setShowNewPw((v) => !v)}
                        className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                      >
                        {showNewPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="account-confirm-pw" className="block text-xs font-bold text-slate-700 mb-1">
                      {t('Confirm New Password')} <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="account-confirm-pw"
                        type={showConfirmPw ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={pwForm.confirm_password}
                        onChange={(e) => setPwForm({ ...pwForm, confirm_password: e.target.value })}
                        placeholder={t('Re-enter new password')}
                        className="w-full pl-3.5 pr-9 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                      <button
                        type="button"
                        aria-label={showConfirmPw ? t('Hide password') : t('Show password')}
                        onClick={() => setShowConfirmPw((v) => !v)}
                        className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                      >
                        {showConfirmPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pwForm.revoke_other_sessions}
                    onChange={(e) => setPwForm({ ...pwForm, revoke_other_sessions: e.target.checked })}
                    className="rounded border-slate-300 text-blue-600 accent-blue-600"
                  />
                  <span>{t('Sign out all other active devices after changing password')}</span>
                </label>
                <div>
                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-extrabold shadow-sm"
                  >
                    {savingPassword
                      ? t('Updating...')
                      : isAdmin
                        ? t('Update Admin Password')
                        : t('Update Password')}
                  </button>
                </div>
              </form>

              {/* Section 3: Active Login Sessions */}
              <div className="space-y-3 pt-5 border-t border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Monitor className="w-4 h-4 text-slate-600" />
                    <h3 className="text-sm font-extrabold text-slate-900">
                      {isAdmin
                        ? t('Active Admin Login Sessions ({count})', { count: sessions.length })
                        : t('Active Login Sessions ({count})', { count: sessions.length })}
                    </h3>
                  </div>
                  {sessions.length > 1 && (
                    <button
                      type="button"
                      disabled={revokingSessions}
                      onClick={handleRevokeOtherSessions}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold transition"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      {revokingSessions ? t('Signing out...') : t('Sign Out Other Devices')}
                    </button>
                  )}
                </div>
                <div className="space-y-2">
                  {sessionsPg.pageItems.map((sess) => (
                    <div
                      key={sess.id}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">
                          {sess.device_id}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {t('Last active:')} {formatDate(sess.last_used_at || sess.created_at, true)}
                        </p>
                      </div>
                      {sess.is_current ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800">
                          {t('Current Device')}
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-700">
                          {t('Active Session')}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
                <Pagination {...sessionsPg.paginationProps} standalone hideWhenSinglePage />
              </div>
            </div>
          )}

          {canManageShopSettings && (tab === 'general' || tab === 'policies') && (
            <form onSubmit={handleSave} className="space-y-4">
              {tab === 'general' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2 flex items-center gap-4 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                    <img
                      src="/logo.png"
                      alt="KAMPANGO PHONES AND ELECTRONICS"
                      className="w-14 h-14 rounded-full object-cover border border-slate-200 shadow-sm shrink-0"
                    />
                    <div>
                      <p className="text-sm font-extrabold text-slate-900">
                        {form.shop_name || 'KAMPANGO PHONES AND ELECTRONICS'}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {t('Main system logo active across login, sidebar, PWA icon, and all printed reports')}
                      </p>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">{t('Shop Name')}</label>
                    <input
                      type="text"
                      value={form.shop_name || ''}
                      onChange={(e) => setForm({ ...form, shop_name: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">{t('Currency')}</label>
                    <input
                      type="text"
                      value={form.currency || 'TZS'}
                      onChange={(e) => setForm({ ...form, currency: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">{t('Phone')}</label>
                    <input
                      type="text"
                      value={form.contact_phone || ''}
                      onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">{t('Email')}</label>
                    <input
                      type="email"
                      value={form.contact_email || ''}
                      onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {t('Physical Shop Address')}
                    </label>
                    <input
                      type="text"
                      value={form.shop_address || ''}
                      onChange={(e) => setForm({ ...form, shop_address: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {t('Receipt Footer Message')}
                    </label>
                    <input
                      type="text"
                      value={form.receipt_footer || ''}
                      onChange={(e) => setForm({ ...form, receipt_footer: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {t('Default Customer Credit Limit (TZS)')}
                    </label>
                    <input
                      type="number"
                      value={form.default_credit_limit || 2500000}
                      onChange={(e) => setForm({ ...form, default_credit_limit: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {t('Max Cashier Discount Limit (%)')}
                    </label>
                    <input
                      type="number"
                      value={form.max_cashier_discount_percent || 5}
                      onChange={(e) =>
                        setForm({ ...form, max_cashier_discount_percent: e.target.value })
                      }
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {t('Default Warranty Duration (Months)')}
                    </label>
                    <input
                      type="number"
                      value={form.default_warranty_months || 12}
                      onChange={(e) =>
                        setForm({ ...form, default_warranty_months: e.target.value })
                      }
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {t('Default Low-Stock Alert Threshold')}
                    </label>
                    <input
                      type="number"
                      value={form.default_low_stock_threshold || 5}
                      onChange={(e) =>
                        setForm({ ...form, default_low_stock_threshold: e.target.value })
                      }
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>
                </div>
              )}
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold"
              >
                {saving ? t('Saving...') : t('Save Settings')}
              </button>
            </form>
          )}

          {canManageShopSettings && tab === 'sync' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">
                    {t('IndexedDB Offline Transaction Queue')}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {t('Local transactions are assigned unique UUIDs and verified server-side to prevent duplicates')}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleManualSync}
                    className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
                  >
                    {t('Sync Now')}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await clearSyncedFromQueue();
                      loadSettingsAndQueue();
                    }}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                  >
                    {t('Clear Synced')}
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                {queue.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">
                    {t('All local transactions are synchronized with the central MySQL database.')}
                  </p>
                ) : (
                  queuePg.pageItems.map((item) => (
                    <div
                      key={item.uuid}
                      className="p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">
                          {t(item.type).toUpperCase()} — UUID: {item.uuid}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {t('Recorded:')} {item.client_timestamp} · {t('Device:')} {item.device_id}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                          item.status === 'synced'
                            ? 'bg-emerald-100 text-emerald-800'
                            : item.status === 'conflict'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {t(item.status)}
                      </span>
                    </div>
                  ))
                )}
              </div>
              <Pagination {...queuePg.paginationProps} standalone />
            </div>
          )}

          {canManageShopSettings && tab === 'backup' && (
            <div className="space-y-4">
              <h2 className="text-sm font-extrabold text-slate-900">
                {t('Database Backup & Recovery (SRS Section 10)')}
              </h2>
              <p className="text-xs text-slate-600">
                {t('Export a complete, verified JSON snapshot of all 29 relational database tables (products, inventory, sales, customer debts, supplier balances, cash sessions, warranties, and audit logs).')}
              </p>
              <p className="text-xs text-slate-500">
                {t('Last Backup Exported:')} <strong>{formatDate(form.last_backup_at, true)}</strong>
              </p>
              <button
                type="button"
                onClick={handleBackupExport}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold"
              >
                <Download className="w-4 h-4" /> {t('Export Full Database Backup')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


