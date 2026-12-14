// The page's last line of defence: a render error shows a calm message with a
// reload button instead of a blank page.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { ErrorBoundary } from '../src/ui/ErrorBoundary'

describe('error boundary', () => {
  it('shows the page as usual until something throws', () => {
    expect(renderToStaticMarkup(<ErrorBoundary where="play"><p>The desk</p></ErrorBoundary>)).toBe('<p>The desk</p>')
  })

  it('after an error, says the campaigns are safe and offers a reload', () => {
    expect(ErrorBoundary.getDerivedStateFromError()).toEqual({ failed: true })
    const reload = vi.fn()
    const b = new ErrorBoundary({ where: 'play', reload, children: <p>The desk</p> })
    b.state = { failed: true }
    const el = b.render() as React.ReactElement<{ children: React.ReactElement<{ onClick?: () => void }>[] }>
    const html = renderToStaticMarkup(el)
    expect(html).toContain('role="alert"')
    expect(html).toContain('Something went wrong')
    expect(html).toContain('Your campaigns are saved on this device')
    expect(html).not.toContain('The desk')
    el.props.children.find((c) => c?.props?.onClick)!.props.onClick!()
    expect(reload).toHaveBeenCalledOnce()
  })

  it('logs where and which version, without throwing again', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    new ErrorBoundary({ where: 'create', children: null }).componentDidCatch(new Error('boom'), { componentStack: '\n  at Studio' })
    expect(log.mock.calls[0]![0]).toMatch(/^GerdQuest .+ \(create\) hit an error:$/)
    log.mockRestore()
  })
})
