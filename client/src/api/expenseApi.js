import api from './axios'

export async function getExpenses(groupId) {
  const { data } = await api.get(`/groups/${groupId}/expenses`)
  return data.expenses
}

export async function addExpense(groupId, expense) {
  const { data } = await api.post(`/groups/${groupId}/expenses`, expense)
  return data.expense
}

export async function deleteExpense(groupId, expenseId) {
  await api.delete(`/groups/${groupId}/expenses/${expenseId}`)
}
