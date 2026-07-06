import { fn } from 'storybook/test'
import Button from './Button'

export default {
  title: 'Components/Button',
  component: Button,
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
  argTypes: {
    type: {
      control: 'select',
      options: ['button', 'submit', 'reset'],
    },
  },
  args: { onClick: fn() },
}

export const Default = {
  args: {
    children: 'Log in',
  },
}

export const Disabled = {
  args: {
    children: 'Log in',
    disabled: true,
  },
}

export const Submit = {
  args: {
    children: 'Submit form',
    type: 'submit',
  },
}

export const LongText = {
  args: {
    children: 'Sign in with a very long provider name',
  },
}
