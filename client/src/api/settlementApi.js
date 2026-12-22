import api from './axios'

export async function getBalances(groupId) {
  const { data } = await api.get(`/groups/${groupId}/balances`)
  return data
}

export async function getSettlements(groupId) {
  const { data } = await api.get(`/groups/${groupId}/settlements`)
  return data.settlements
}

export async function addSettlement(groupId, settlement) {
  const { data } = await api.post(`/groups/${groupId}/settlements`, settlement)
  return data.settlement
}
