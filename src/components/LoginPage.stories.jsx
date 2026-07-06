import { fn } from 'storybook/test'
import LoginPage from './LoginPage'

export default {
  title: 'Pages/LoginPage',
  component: LoginPage,
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs'],
  args: { onLogin: fn() },
}

export const Default = {}

export const WithPrefilledValues = {
  parameters: {
    /**
     * Simulates a state where username/password fields are filled.
     * In a real app this would require interacting with the inputs;
     * for visual testing we rely on the Input component's own stories.
     */
  },
}
