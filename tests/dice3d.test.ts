// The 3D dice only show a number the game already rolled. These check that
// every die the game throws is passed to the dice library as a forced result
// it can land on, the d100 included (thrown as a percentile die and a d10).
import { describe, expect, it } from 'vitest'
import { notation } from '@gerdquest/dice'
import { can3d, dieScale } from '../src/ui/dice3d'

describe('3D dice notation', () => {
  it('forces each die to land on the rolled number, in order', () => {
    expect(notation([{ sides: 20, value: 17 }])).toBe('1d20@17')
    expect(notation([{ sides: 20, value: 1 }, { sides: 8, value: 5 }, { sides: 4, value: 4 }])).toBe('1d20+1d8+1d4@1,5,4')
    for (const sides of [4, 6, 8, 10, 12, 20] as const) expect(notation([{ sides, value: sides }])).toBe(`1d${sides}@${sides}`)
  })

  it('throws a d100 as tens and ones; the library counts "00" as 100 and "0" as 10', () => {
    expect(notation([{ sides: 100, value: 47 }])).toBe('1d100+1d10@40,7')
    expect(notation([{ sides: 100, value: 40 }])).toBe('1d100+1d10@40,10')
    expect(notation([{ sides: 100, value: 7 }])).toBe('1d100+1d10@100,7')
    expect(notation([{ sides: 100, value: 100 }])).toBe('1d100+1d10@100,10')
  })

  it('reads every d100 result back as the number the game rolled', () => {
    for (let v = 1; v <= 100; v++) {
      const [tens, ones] = notation([{ sides: 100, value: v }]).split('@')[1].split(',').map(Number)
      // As at the table: "00" + "0" is 100, otherwise tens + ones (the library's 100 is "00", its 10 is "0").
      const shown = (tens % 100) + (ones % 10)
      expect(shown === 0 ? 100 : shown, String(v)).toBe(v)
    }
  })
})

describe('3D dice availability', () => {
  it('is off without a browser window, so the roll panel shows its flat die', () => {
    expect(can3d()).toBe(false)
  })
})

describe('3D dice size', () => {
  it('shrinks the dice with the screen, within limits', () => {
    const desktop = dieScale(1440, 900)
    const tablet = dieScale(768, 1024)
    const phone = dieScale(390, 844)
    expect(desktop).toBeGreaterThan(tablet)
    expect(tablet).toBeGreaterThan(phone)
    // Portrait or landscape, a tablet gets the same dice.
    expect(dieScale(1024, 768)).toBe(tablet)
    // Never larger than full size, never too small to read.
    expect(dieScale(3840, 2160)).toBe(1)
    expect(dieScale(320, 568)).toBeGreaterThanOrEqual(0.4)
  })
})
