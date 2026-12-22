const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' })

export const formatDate = (date) => dateFormat.format(new Date(date))

// Marks the logged-in user in lists of people, for example "Amit (you)".
export const displayName = (person, user) =>
  person.id === user.id ? `${person.name} (you)` : person.name
