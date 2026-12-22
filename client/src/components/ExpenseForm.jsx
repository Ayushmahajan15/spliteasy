import { useId } from 'react'
import { addExpense } from '../api/expenseApi'
import { useAuth } from '../context/useAuth'
import { FormError } from '../utils/errors'
import { formatRupees, parseRupees } from '../utils/money'
import { useForm } from '../utils/useForm'
import FormField from './FormField'

const SPLIT_TYPES = [
  { value: 'equal', label: 'Equally' },
  { value: 'custom', label: 'By custom amounts' },
]

// Each member has their own checkbox and share box, so each needs its own field name.
const includedField = (member) => `included-${member.id}`
const shareField = (member) => `share-${member.id}`

// A box that was never touched has no value yet. This also covers someone who
// joins the group while the form is open.
const isIncluded = (value) => value ?? true
const shareText = (value) => value ?? ''

// Turns what was typed into the body the API expects. Only problems that need
// rupee wording are found here, because the API's own messages are about paise.
function buildExpense(values, members) {
  const { description, paidBy, splitType } = values
  const errors = {}

  const amount = parseRupees(values.amount)
  if (!amount) {
    errors.amount = 'Enter an amount in rupees, such as 250 or 250.50'
  }

  const expense = { description, amount, paidBy, splitType }

  if (splitType === 'equal') {
    expense.participants = members
      .filter((member) => isIncluded(values[includedField(member)]))
      .map((member) => member.id)

    if (expense.participants.length === 0) {
      errors.participants = 'Choose at least one person'
    }
  } else {
    // An empty box means that this person does not share the cost.
    const sharing = members.filter((member) => shareText(values[shareField(member)]).trim())
    expense.splits = sharing.map((member) => ({
      user: member.id,
      share: parseRupees(values[shareField(member)]),
    }))

    sharing.forEach((member, index) => {
      if (!expense.splits[index].share) {
        errors[shareField(member)] = 'Enter an amount above 0, or leave this empty'
      }
    })

    const total = expense.splits.reduce((sum, { share }) => sum + share, 0)
    if (sharing.length === 0) {
      errors.splits = 'Enter a share for at least one person'
    } else if (Object.keys(errors).length === 0 && total !== amount) {
      errors.splits = 'Shares must add up to the total amount'
    }
  }

  if (Object.keys(errors).length > 0) {
    throw new FormError(errors)
  }
  return expense
}

function describeRemaining(amountText, shareTexts) {
  const amount = parseRupees(amountText)
  if (!amount) {
    return 'Enter the amount to see how much is left to assign.'
  }

  const shares = shareTexts.filter((text) => text.trim()).map(parseRupees)
  if (shares.includes(null)) {
    return 'One of the shares is not a valid amount.'
  }

  const remaining = amount - shares.reduce((sum, share) => sum + share, 0)
  if (remaining === 0) {
    return 'Everything is assigned.'
  }
  return remaining > 0
    ? `${formatRupees(remaining)} left to assign.`
    : `${formatRupees(-remaining)} too much.`
}

function ExpenseForm({ groupId, members, onAdded }) {
  const { user } = useAuth()
  const peopleErrorId = useId()
  const { field, fieldErrors, formError, submitting, handleSubmit } = useForm(
    { description: '', amount: '', paidBy: user.id, splitType: 'equal' },
    async (values) => {
      await addExpense(groupId, buildExpense(values, members))
      await onAdded()
    },
  )

  const splitType = field('splitType')
  const isEqual = splitType.value === 'equal'
  const nameOf = (member) => (member.id === user.id ? `${member.name} (you)` : member.name)

  // The API names a person by position, such as participants[1] or splits[0].user.
  const peopleField = isEqual ? 'participants' : 'splits'
  const peopleError = Object.entries(fieldErrors).find(([name]) => name.startsWith(peopleField))?.[1]

  return (
    <form onSubmit={handleSubmit} noValidate>
      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}
      <FormField
        label="Description"
        placeholder="Hotel"
        autoComplete="off"
        {...field('description')}
      />
      <FormField
        label="Amount in rupees"
        inputMode="decimal"
        placeholder="250.50"
        autoComplete="off"
        {...field('amount')}
      />
      <FormField label="Paid by" as="select" {...field('paidBy')}>
        {members.map((member) => (
          <option key={member.id} value={member.id}>
            {nameOf(member)}
          </option>
        ))}
      </FormField>

      <fieldset className="choices">
        <legend>Split</legend>
        {SPLIT_TYPES.map(({ value, label }) => (
          <label key={value} className="choice">
            <input
              type="radio"
              name={splitType.name}
              value={value}
              checked={splitType.value === value}
              onChange={splitType.onChange}
            />
            {label}
          </label>
        ))}
      </fieldset>

      <fieldset className="choices" aria-describedby={peopleError ? peopleErrorId : undefined}>
        <legend>{isEqual ? 'Split between' : 'Share for each person, in rupees'}</legend>
        {isEqual &&
          members.map((member) => {
            const { name, value, onChange } = field(includedField(member))
            return (
              <label key={member.id} className="choice">
                <input type="checkbox" name={name} checked={isIncluded(value)} onChange={onChange} />
                {nameOf(member)}
              </label>
            )
          })}
        {!isEqual && (
          <>
            <p className="field-hint">Leave a box empty if that person does not share the cost.</p>
            <div className="share-fields">
              {members.map((member) => {
                const share = field(shareField(member))
                return (
                  <FormField
                    key={member.id}
                    label={nameOf(member)}
                    inputMode="decimal"
                    autoComplete="off"
                    {...share}
                    value={shareText(share.value)}
                  />
                )
              })}
            </div>
            <p className="remaining" role="status">
              {describeRemaining(
                field('amount').value,
                members.map((member) => shareText(field(shareField(member)).value)),
              )}
            </p>
          </>
        )}
        {peopleError && (
          <p id={peopleErrorId} className="field-error" role="alert">
            {peopleError}
          </p>
        )}
      </fieldset>

      <button className="button" disabled={submitting}>
        {submitting ? 'Adding...' : 'Add expense'}
      </button>
    </form>
  )
}

export default ExpenseForm
