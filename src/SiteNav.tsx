import { Button } from '@/components/ui/button'
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { MenuIcon, XIcon } from 'lucide-react'

const links = [
  { href: '#catalog', label: 'Каталог' },
  { href: '#order', label: 'Как заказать' },
  { href: '#telegram', label: 'Telegram' },
]

/** Ссылки по странице: в шапке на широком экране. */
export function SiteNav() {
  return (
    <nav aria-label="Разделы" className="hidden gap-1 md:flex">
      {links.map(({ href, label }) => (
        <Button key={href} asChild variant="ghost">
          <a href={href}>{label}</a>
        </Button>
      ))}
    </nav>
  )
}

/** Те же ссылки за кнопкой меню на телефоне. */
export function SiteMenu() {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" className="md:hidden" aria-label="Меню">
          <MenuIcon />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" showCloseButton={false} aria-describedby={undefined}>
        <SheetHeader className="flex-row items-center justify-between">
          <SheetTitle className="text-lg">Меню</SheetTitle>
          <SheetClose asChild>
            <Button variant="ghost" size="icon-lg" aria-label="Закрыть меню">
              <XIcon />
            </Button>
          </SheetClose>
        </SheetHeader>
        <nav aria-label="Разделы" className="flex flex-col px-2">
          {links.map(({ href, label }) => (
            <SheetClose key={href} asChild>
              <a className="rounded-md px-2 py-3 text-base hover:bg-muted" href={href}>
                {label}
              </a>
            </SheetClose>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  )
}
