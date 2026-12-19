import { Prisma } from '@prisma/client'
import { prisma } from './db.ts'
import { getMenuItem } from './menuStore.ts'
import type {
  CartLine,
  Order,
  OrderStatus,
  RestaurantState,
  RestaurantTable,
  StatusEvent,
} from './types.ts'

function toTable(row: {
  id: string
  number: number
  status: string
  callingWaiter: boolean
  requestingBill: boolean
}): RestaurantTable {
  return {
    id: row.id,
    number: row.number,
    status: row.status as RestaurantTable['status'],
    callingWaiter: row.callingWaiter,
    requestingBill: row.requestingBill,
  }
}

function toOrder(row: {
  id: string
  tableId: string
  status: string
  createdAt: Date
  statusHistory: unknown
  staffId: string | null
  staffName: string | null
  needsKitchen: boolean
  lines: {
    id: string
    menuItemId: string
    name: string
    unitPrice: number
    quantity: number
    pontoCarne: string | null
    removidos: string[]
    observacao: string
  }[]
}): Order {
  return {
    id: row.id,
    tableId: row.tableId,
    status: row.status as OrderStatus,
    createdAt: row.createdAt.getTime(),
    statusHistory: (row.statusHistory as StatusEvent[]) ?? [],
    staffId: row.staffId ?? undefined,
    staffName: row.staffName ?? undefined,
    needsKitchen: row.needsKitchen,
    lines: row.lines.map((l) => ({
      lineId: l.id,
      menuItemId: l.menuItemId,
      name: l.name,
      unitPrice: l.unitPrice,
      quantity: l.quantity,
      pontoCarne: l.pontoCarne ?? undefined,
      removidos: l.removidos,
      observacao: l.observacao,
    })),
  }
}

export async function getState(tenantId: string): Promise<RestaurantState> {
  const [tables, orders] = await Promise.all([
    prisma.restaurantTable.findMany({ where: { tenantId }, orderBy: { number: 'asc' } }),
    prisma.order.findMany({
      where: { tenantId },
      include: { lines: true },
      orderBy: { createdAt: 'asc' },
    }),
  ])
  return { tables: tables.map(toTable), orders: orders.map(toOrder) }
}

export async function getOrdersForTable(tenantId: string, tableId: string): Promise<Order[]> {
  const orders = await prisma.order.findMany({
    where: { tenantId, tableId },
    include: { lines: true },
    orderBy: { createdAt: 'asc' },
  })
  return orders.map(toOrder)
}

async function nextOrderCode(): Promise<string> {
  const rows =
    await prisma.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('order_code_seq') AS nextval`
  return `PED-${String(rows[0].nextval).padStart(3, '0')}`
}

export async function placeOrder(
  tenantId: string,
  tableId: string,
  lines: CartLine[],
  staff?: { id: string; name: string },
): Promise<Order | null> {
  if (lines.length === 0) return null
  const table = await prisma.restaurantTable.findFirst({ where: { id: tableId, tenantId } })
  if (!table) return null

  const pricedLines = await Promise.all(
    lines.map(async (line) => {
      const priced = await getMenuItem(tenantId, line.menuItemId)
      return {
        needsKitchen: priced?.needsKitchen ?? true,
        data: {
          menuItemId: line.menuItemId,
          name: priced?.name ?? line.menuItemId,
          unitPrice: priced?.price ?? 0,
          quantity: line.quantity,
          pontoCarne: line.pontoCarne,
          removidos: line.removidos,
          observacao: line.observacao,
        },
      }
    }),
  )

  // Itens que passam pela cozinha e itens que o garçom entrega direto viram
  // pedidos separados: o primeiro segue o fluxo recebido → preparando →
  // pronto; o segundo já nasce "pronto" e fica só esperando a entrega.
  const kitchenLines = pricedLines.filter((l) => l.needsKitchen).map((l) => l.data)
  const directLines = pricedLines.filter((l) => !l.needsKitchen).map((l) => l.data)

  const now = new Date()
  const created: Order[] = []
  for (const [needsKitchen, group] of [
    [true, kitchenLines],
    [false, directLines],
  ] as const) {
    if (group.length === 0) continue
    const row = await prisma.order.create({
      data: {
        id: await nextOrderCode(),
        tenantId,
        tableId,
        status: needsKitchen ? 'recebido' : 'pronto',
        needsKitchen,
        createdAt: now,
        statusHistory: needsKitchen
          ? [{ status: 'recebido', at: now.getTime() }]
          : [
              { status: 'recebido', at: now.getTime() },
              { status: 'pronto', at: now.getTime() },
            ],
        staffId: staff?.id,
        staffName: staff?.name,
        lines: { create: group },
      },
      include: { lines: true },
    })
    created.push(toOrder(row))
  }

  if (table.status === 'livre') {
    await prisma.restaurantTable.update({ where: { id: tableId }, data: { status: 'ocupada' } })
  }

  return created[0] ?? null
}

export async function setOrderStatus(tenantId: string, orderId: string, status: OrderStatus) {
  const existing = await prisma.order.findFirst({ where: { id: orderId, tenantId } })
  if (!existing) return
  const history = ((existing.statusHistory as unknown as StatusEvent[]) ?? []).concat({
    status,
    at: Date.now(),
  })
  await prisma.order.update({
    where: { id: orderId },
    data: { status, statusHistory: history as unknown as Prisma.InputJsonValue },
  })
}

// Só dá pra cancelar enquanto a cozinha não começou (status "recebido").
// O pedido é removido de vez — não entra na conta nem nos relatórios.
export async function cancelOrder(tenantId: string, orderId: string) {
  const order = await prisma.order.findFirst({ where: { id: orderId, tenantId } })
  if (!order) throw new Error('Pedido não encontrado')
  // Pedido de cozinha: só enquanto "recebido". Pedido sem cozinha: até ser entregue.
  const cancellable = order.needsKitchen
    ? order.status === 'recebido'
    : order.status !== 'entregue'
  if (!cancellable) {
    throw new Error(
      order.needsKitchen
        ? 'A cozinha já iniciou este pedido — não é possível cancelar'
        : 'Este pedido já foi entregue — não é possível cancelar',
    )
  }
  await prisma.order.delete({ where: { id: orderId } })
  const remaining = await prisma.order.count({ where: { tenantId, tableId: order.tableId } })
  if (remaining === 0) {
    await prisma.restaurantTable.updateMany({
      where: { id: order.tableId, tenantId, status: 'ocupada', requestingBill: false },
      data: { status: 'livre' },
    })
  }
}

export async function callWaiter(tenantId: string, tableId: string) {
  await prisma.restaurantTable.updateMany({
    where: { id: tableId, tenantId },
    data: { callingWaiter: true },
  })
}

export async function acknowledgeCall(tenantId: string, tableId: string) {
  await prisma.restaurantTable.updateMany({
    where: { id: tableId, tenantId },
    data: { callingWaiter: false },
  })
}

export async function requestBill(tenantId: string, tableId: string) {
  await prisma.restaurantTable.updateMany({
    where: { id: tableId, tenantId },
    data: { requestingBill: true, status: 'aguardando_conta' },
  })
}

export async function closeTable(tenantId: string, tableId: string) {
  await prisma.order.deleteMany({ where: { tableId, tenantId } })
  await prisma.restaurantTable.updateMany({
    where: { id: tableId, tenantId },
    data: { status: 'livre', callingWaiter: false, requestingBill: false },
  })
}
