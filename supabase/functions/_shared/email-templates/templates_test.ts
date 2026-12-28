import * as React from 'npm:react@18.3.1'
import { renderAsync } from 'npm:@react-email/components@0.0.22'
import { SignupEmail } from './signup.tsx'
import { InviteEmail } from './invite.tsx'
import { MagicLinkEmail } from './magic-link.tsx'
import { RecoveryEmail } from './recovery.tsx'
import { EmailChangeEmail } from './email-change.tsx'

const url = 'https://example.test/verify?token=abc123&type=signup&redirect_to=https://example.test/hub'
const templates: Record<string, React.ComponentType<any>> = {
  SignupEmail, InviteEmail, MagicLinkEmail, RecoveryEmail, EmailChangeEmail,
}

for (const [name, Template] of Object.entries(templates)) {
  Deno.test(`${name} works when the button is hidden`, async () => {
    const element = React.createElement(Template, {
      siteName: 'Empowered DLD', siteUrl: 'https://example.test', recipient: 'a@example.test',
      confirmationUrl: url, email: 'b@example.test', oldEmail: 'a@example.test', newEmail: 'b@example.test',
    })
    const html = await renderAsync(element)
    const escaped = url.replaceAll('&', '&amp;')
    if (html.split(`href="${escaped}"`).length !== 3) throw new Error('Expected button and written link')
    if (!html.includes(`>${escaped}</a>`)) throw new Error('Full link is not visible')
    if (html.includes('hsl(')) throw new Error('Outlook ignores hsl() colours')
    const text = await renderAsync(element, { plainText: true })
    if (!text.includes(url)) throw new Error('Plain text version lost the link')
    const out = Deno.env.get('EMAIL_PREVIEW_DIR')
    if (out) await Deno.writeTextFile(`${out}/${name}.html`, html)
  })
}
