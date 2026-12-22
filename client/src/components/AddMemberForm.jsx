import { addMember } from '../api/groupApi'
import { useForm } from '../utils/useForm'
import FormField from './FormField'

function AddMemberForm({ groupId, onAdded }) {
  const { field, formError, submitting, handleSubmit } = useForm(
    { email: '' },
    async ({ email }) => onAdded(await addMember(groupId, email)),
  )

  return (
    <form className="inline-form" onSubmit={handleSubmit} noValidate>
      <FormField
        label="Add a member by email"
        type="email"
        autoComplete="off"
        hint="They need a SplitEasy account first."
        {...field('email')}
        error={field('email').error || formError}
      />
      <button className="button" disabled={submitting}>
        {submitting ? 'Adding...' : 'Add member'}
      </button>
    </form>
  )
}

export default AddMemberForm
