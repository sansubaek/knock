'use server'

import { settle, startPay } from '@/lib/shop/pay'
import { createOrder, findOrder } from '@/lib/shop/shop'

export async function orderAction(input: Record<string, unknown>) {
  return createOrder(input && typeof input === 'object' ? input : {})
}

export async function findAction(no: string, phone: string) {
  return findOrder(no, phone)
}

export async function payStartAction(no: string, phone: string) {
  return startPay(no, phone)
}

export async function payDoneAction(no: string) {
  return settle(String(no ?? ''))
}
