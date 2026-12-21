import { prisma } from './db.ts'
import type { Bill, BillLine, Order, PaymentMethod } from './types.ts'

export const TIP_RATE = 0.1

function toBill(row: {
  id: string
  tableId: string
  tableNumber: number
  subtotal: number
  loyaltyDiscount: number
  total: number
  paymentMethod: string
  splitCount: number
  perPerson: number
  tipAmount: number
  tipPaid: boolean
  customerPhone: string | null
  pointsEarned: number
  pointsRedeemed: number
  prepMinutesSamples: number[]
  createdAt: Date
  staffId: string | null
  staffName: string | null
  lines: { name: string; quantity: number; unitPrice: number }[]
}): Bill {
  return {
    id: row.id,
    tableId: row.tableId,
    tableNumber: row.tableNumber,
    lines: row.lines,
    subtotal: row.subtotal,
    loyaltyDiscount: row.loyaltyDiscount,
    total: row.total,
    paymentMethod: row.paymentMethod as PaymentMethod,
    splitCount: row.splitCount,
    perPerson: row.perPerson,
    tipAmount: row.tipAmount,
    tipPaid: row.tipPaid,
    customerPhone: row.customerPhone ?? undefined,
    pointsEarned: row.pointsEarned,
    pointsRedeemed: row.pointsRedeemed,
    prepMinutesSamples: row.prepMinutesSamples,
    createdAt: row.createdAt.getTime(),
    staffId: row.staffId ?? undefined,
    staffName: row.staffName ?? undefined,
  }
}

export async function createBill(
  tenantId: string,
  input: {
    tableId: string
    tableNumber: number
    orders: Order[]
    paymentMethod: PaymentMethod
    splitCount: number
    tipPaid: boolean
    customerPhone?: string
    loyaltyDiscount: number
    pointsEarned: number
    pointsRedeemed: number
    staff?: { id: string; name: string }
  },
): Promise<Bill> {
  const lines: BillLine[] = input.orders.flatMap((o) =>
    o.lines.map((l) => ({ name: l.name, quantity: l.quantity, unitPrice: l.unitPrice })),
  )
  const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0)
  const total = Math.max(0, subtotal - input.loyaltyDiscount)
  const splitCount = Math.max(1, input.splitCount)
  const tipAmount = Math.round(total * TIP_RATE * 100) / 100
  // Quanto cada pessoa efetivamente paga: consumo + gorjeta, se o cliente a pagou.
  const payable = total + (input.tipPaid ? tipAmount : 0)

  const prepMinutesSamples = input.orders.flatMap((o) => {
    if (!o.needsKitchen) return []
    const received = o.statusHistory?.find((e) => e.status === 'recebido')?.at
    const ready = o.statusHistory?.find((e) => e.status === 'pronto')?.at
    if (!received || !ready || ready <= received) return []
    return [(ready - received) / 60000]
  })

  const row = await prisma.bill.create({
    data: {
      id: `NF-${Date.now().toString(36).toUpperCase()}`,
      tenantId,
      tableId: input.tableId,
      tableNumber: input.tableNumber,
      subtotal,
      loyaltyDiscount: input.loyaltyDiscount,
      total,
      paymentMethod: input.paymentMethod,
      splitCount,
      perPerson: payable / splitCount,
      tipAmount,
      tipPaid: input.tipPaid,
      customerPhone: input.customerPhone,
      pointsEarned: input.pointsEarned,
      pointsRedeemed: input.pointsRedeemed,
      prepMinutesSamples,
      staffId: input.staff?.id,
      staffName: input.staff?.name,
      lines: { create: lines },
    },
    include: { lines: true },
  })

  return toBill(row)
}

export async function getBill(tenantId: string, id: string): Promise<Bill | undefined> {
  const row = await prisma.bill.findFirst({ where: { id, tenantId }, include: { lines: true } })
  return row ? toBill(row) : undefined
}

export async function deleteBill(tenantId: string, id: string): Promise<boolean> {
  const existing = await prisma.bill.findFirst({ where: { id, tenantId } })
  if (!existing) return false
  // Review.billId não tem cascade — apaga as avaliações primeiro.
  await prisma.$transaction([
    prisma.review.deleteMany({ where: { billId: id, tenantId } }),
    prisma.bill.delete({ where: { id } }),
  ])
  return true
}

export async function getAllBills(tenantId: string): Promise<Bill[]> {
  const rows = await prisma.bill.findMany({
    where: { tenantId },
    include: { lines: true },
    orderBy: { createdAt: 'asc' },
  })
  return rows.map(toBill)
}

// Powers the Fase 8 reports (period filter, daily series, comparisons) —
// filters at the database level instead of fetching everything and
// filtering in JS, since that stops scaling once a tenant has a real
// history of bills.
export async function getBillsInRange(tenantId: string, from: number, to: number): Promise<Bill[]> {
  const rows = await prisma.bill.findMany({
    where: { tenantId, createdAt: { gte: new Date(from), lt: new Date(to) } },
    include: { lines: true },
    orderBy: { createdAt: 'asc' },
  })
  return rows.map(toBill)
}
