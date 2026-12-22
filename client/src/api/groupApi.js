import api from './axios'

export async function getGroups() {
  const { data } = await api.get('/groups')
  return data.groups
}

export async function createGroup(name) {
  const { data } = await api.post('/groups', { name })
  return data.group
}

export async function getGroup(groupId) {
  const { data } = await api.get(`/groups/${groupId}`)
  return data.group
}

export async function addMember(groupId, email) {
  const { data } = await api.post(`/groups/${groupId}/members`, { email })
  return data.group
}
