import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { server } from '@/test/mocks/server'
import { renderWithProviders } from '@/test/testUtils'
import ListOrdersTab from '../ListOrdersTab'

const API = 'http://localhost:8001/api/v1'
const LIST_ID = 7

const NAME = 'Ana <b>Pop</b>'
const ADDRESS = 'Str. Florilor 1 <img src="x" onerror="alert(1)">'
const NOTES = '<meta http-equiv="refresh" content="0;url=https://example.com"><script>alert(1)</script>'
const DELIVERY_TYPE = 'Livrare <i>rapidă</i>'
const PRODUCT = 'Pâine & <u>unt</u>'

// The window that the page prints from: keeps what was written into it
const stubPrintWindow = () => {
  const write = vi.fn()
  vi.spyOn(window, 'open').mockReturnValue({ document: { write, close: vi.fn() } } as unknown as Window)

  return {
    printedPage: () => {
      expect(write).toHaveBeenCalledTimes(1)
      return new DOMParser().parseFromString(write.mock.calls[0][0], 'text/html')
    },
  }
}

// Only the page's own tags may be there: anything else came from the data
const expectNoInjectedTags = (page: Document) => {
  expect(page.querySelectorAll('script, img, b, i, u, meta[http-equiv]')).toHaveLength(0)
}

beforeEach(() => {
  server.use(
    http.get(`${API}/orders`, () =>
      HttpResponse.json([
        {
          id: 1,
          nume_client: NAME,
          data_plasarii: '2026-01-10T10:00:00Z',
          liste_id: LIST_ID,
          delivery_type_id: 3,
          payment_method_id: 1,
          delivery_address: ADDRESS,
          order_notes: NOTES,
          created_at: '2026-01-10T10:00:00Z',
          updated_at: '2026-01-10T10:00:00Z',
          items: [{ comenzi_id: 1, produse_id: 5, pret_produs: 10, cantitate_produs: 2, unitati_id: 1 }],
        },
      ])
    ),
    http.get(`${API}/liste/${LIST_ID}`, () => HttpResponse.json({ id: LIST_ID, data: '2026-01-15' })),
    http.get(`${API}/liste/${LIST_ID}/products/ordered`, () =>
      HttpResponse.json({
        categories: [{ id: 1, name: 'Pâine', products: [{ id: 5, nume: PRODUCT, pret: 10, unitati_id: 1 }] }],
      })
    ),
    http.get(`${API}/tipuri-livrare`, () =>
      HttpResponse.json([{ id: 3, denumire: DELIVERY_TYPE, order_index: 0 }])
    ),
    http.get(`${API}/modalitati-plata`, () => HttpResponse.json([{ id: 1, name: 'Numerar', description: '' }]))
  )
})

afterEach(() => {
  vi.restoreAllMocks()
})

const renderTab = async () => {
  renderWithProviders(<ListOrdersTab listId={LIST_ID} />)
  // The totals appear once the orders and the products are there, and the
  // delivery type's name once the delivery types are
  await screen.findByRole('heading', { name: 'Total Comenzi per Produs' })
  await screen.findAllByText(new RegExp('Livrare <i>rapidă</i>'))
}

// Neither three-dot button has a name, so find each through the heading beside it
const openMenuBeside = async (user: ReturnType<typeof userEvent.setup>, heading: string) => {
  let box = screen.getByRole('heading', { name: heading }).parentElement
  while (box && !box.querySelector('button')) box = box.parentElement
  await user.click(box!.querySelector('button')!)
}

describe('Printing the orders of a list', () => {
  test.each([
    ['grouped by delivery', true],
    ['not grouped', false],
  ])('%s: prints the data as text, not as HTML', async (_name, grouped) => {
    const user = userEvent.setup()
    const { printedPage } = stubPrintWindow()
    await renderTab()

    if (!grouped) {
      await user.click(screen.getByRole('button', { name: 'Toggle opțiuni avansate' }))
      await user.click(screen.getByRole('checkbox', { name: /grupează/i }))
    }
    await openMenuBeside(user, 'Comenzi pentru această listă')
    await user.click(screen.getByRole('button', { name: 'Tipareste Lista' }))

    const page = printedPage()
    expectNoInjectedTags(page)

    const order = page.querySelector('.order-content')!
    expect(order.textContent).toContain(NAME)
    expect(order.textContent).toContain(`2 x ${PRODUCT} (20 RON)`)
    expect(order.textContent).toContain(`Livrare la adresa: ${ADDRESS}`)
    expect(order.textContent).toContain(`Observații: ${NOTES}`)
    // Each line of the order still starts on a line of its own
    expect(order.querySelectorAll('br').length).toBeGreaterThan(4)

    // Only the grouped page has the delivery type as a heading
    expect(page.querySelectorAll('.delivery-title')).toHaveLength(grouped ? 1 : 0)
    if (grouped) {
      expect(page.querySelector('.delivery-title')!.textContent).toBe(DELIVERY_TYPE)
    }
  })

  test('totals: prints the product names as text, not as HTML', async () => {
    const user = userEvent.setup()
    const { printedPage } = stubPrintWindow()
    await renderTab()

    await openMenuBeside(user, 'Total Comenzi per Produs')
    await user.click(screen.getByRole('button', { name: 'Tipărește' }))

    const page = printedPage()
    expectNoInjectedTags(page)
    expect(page.querySelector('.name')!.textContent).toBe(PRODUCT)
    expect(page.querySelector('.qty')!.textContent).toBe('2')
  })
})
