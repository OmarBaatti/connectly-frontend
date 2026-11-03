import { describeError } from '../../api/errors'
import { FormMessage } from '../../components/Button'
import { usePrivacy } from '../../people/usePeople'

function Switch({ label, hint, checked, disabled, onChange }: { label: string; hint: string; checked: boolean; disabled: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-edge p-3.5">
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 size-4 accent-[var(--accent)]"
      />
      <span>
        <span className="block text-sm font-medium">{label}</span>
        <span className="mt-0.5 block text-xs text-ink-soft">{hint}</span>
      </span>
    </label>
  )
}

/** Three switches: whether you appear in the people list, whether others can see when you are online, and who may message you first. */
export function PrivacySection() {
  const { privacy, update } = usePrivacy()
  const settings = privacy.data
  const busy = update.isPending || !settings

  return (
    <section aria-labelledby="visibility-heading" className="flex flex-col gap-3">
      <h2 id="visibility-heading" className="text-sm font-medium">
        Visibility
      </h2>
      <Switch
        label="Show me in the people list"
        hint="Others can find you by name. Your messages and profile stay visible either way."
        checked={settings?.listed ?? true}
        disabled={busy}
        onChange={(listed) => update.mutate({ listed })}
      />
      <Switch
        label="Show when I am online"
        hint="A green dot appears next to your name while you are using Connectly."
        checked={settings?.showOnline ?? true}
        disabled={busy}
        onChange={(showOnline) => update.mutate({ showOnline })}
      />
      <Switch
        label="Allow messages from strangers"
        hint="When off, only friends can start a private chat with you. Others have to send a friend request first."
        checked={settings?.allowStrangerMessages ?? true}
        disabled={busy}
        onChange={(allowStrangerMessages) => update.mutate({ allowStrangerMessages })}
      />
      <FormMessage error={update.isError ? describeError(update.error) : privacy.isError ? describeError(privacy.error) : null} />
    </section>
  )
}
