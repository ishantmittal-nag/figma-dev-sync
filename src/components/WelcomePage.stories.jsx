import { fn } from 'storybook/test'
import WelcomePage from './WelcomePage'

export default {
  title: 'Pages/WelcomePage',
  component: WelcomePage,
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs'],
  args: { onLogout: fn() },
}

export const Default = {
  args: {
    username: "ishant",
  },
}

export const LongUsername = {
  args: {
    username: 'AlexanderTheGreat',
  },
}
