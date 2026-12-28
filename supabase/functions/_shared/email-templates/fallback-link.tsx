/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'

import { Link, Text } from 'npm:@react-email/components@0.0.22'

// The address is shown in full so it can still be copied when an email app
// hides the button or switches links off (Outlook and Hotmail do this in Junk).
export const FallbackLink = ({ href }: { href: string }) => (
  <Text style={text}>
    If the button doesn't show or doesn't work, copy and paste this link into
    your browser:
    <br />
    <Link href={href} style={link}>
      {href}
    </Link>
  </Text>
)

const text = {
  textAlign: 'left' as const,
  fontSize: '14px',
  color: '#545454',
  lineHeight: '1.5',
  margin: '24px 0 0',
}
const link = {
  color: '#6640bf',
  textDecoration: 'underline',
  wordBreak: 'break-all' as const,
}
