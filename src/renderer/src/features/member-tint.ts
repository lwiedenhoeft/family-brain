import type { ProfileId } from '../../../shared/settings'

// One pastel colour per family member, so who-does-what reads at a glance, as on a wall calendar.
export const tint: Record<ProfileId, { soft: string; strong: string; ring: string }> = {
  a: { soft: 'bg-member-a-soft', strong: 'text-member-a', ring: 'ring-member-a' },
  b: { soft: 'bg-member-b-soft', strong: 'text-member-b', ring: 'ring-member-b' },
  shared: {
    soft: 'bg-member-shared-soft',
    strong: 'text-member-shared',
    ring: 'ring-member-shared'
  }
}
