import { fn } from 'storybook/test'
import Input from './Input'

export default {
  title: 'Components/Input',
  component: Input,
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
  argTypes: {
    type: {
      control: 'select',
      options: ['text', 'password', 'email'],
    },
  },
  args: { onChange: fn() },
}

export const Default = {
  args: {
    id: 'username',
    label: 'Username',
    value: '',
    type: 'text',
  },
}

export const Filled = {
  args: {
    id: 'username',
    label: 'Username',
    value: "samdeep",
    type: 'text',
  },
}

export const WithError = {
  args: {
    id: 'username',
    label: 'Username',
    value: '',
    type: 'text',
    error: 'This field is required',
  },
}

export const Password = {
  args: {
    id: 'password',
    label: 'Password',
    value: 'secret123',
    type: 'password',
  },
}
