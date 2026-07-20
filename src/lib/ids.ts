import { customAlphabet } from 'nanoid'

const alphabet = '0123456789abcdefghijklmnopqrstuvwxyz'
const nano = customAlphabet(alphabet, 12)
const tokenNano = customAlphabet(
  '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
  24,
)

export function createFormId() {
  return nano()
}

export function createEditToken() {
  return tokenNano()
}

export function createId() {
  return nano()
}
