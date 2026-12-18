import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ClockIcon, MapPinIcon, PhoneIcon, TruckIcon } from 'lucide-react'
import { BAR_HOURS, PHONE, SHOP_HOURS } from '../shared/contacts.ts'
import { Backdrop } from './Backdrop.tsx'

const steps = [
  { title: 'Выберите товары', text: 'Добавьте в корзину всё, что нужно для домашнего бара.' },
  { title: 'Оставьте имя и телефон', text: 'Регистрация не нужна, комментарий по желанию.' },
  { title: 'Дождитесь звонка', text: 'Мы подтвердим заказ по телефону. Оплата при получении.' },
]

const schedules = [
  { title: 'Часы работы магазина', hours: SHOP_HOURS },
  { title: 'Часы работы бара', hours: BAR_HOURS },
]

export function HowToOrder({ className }: { className: string }) {
  return (
    <section id="order" className="relative isolate scroll-mt-16 border-t py-10 md:py-16" aria-labelledby="order-title">
      <Backdrop name="wall" />
      <div className={className}>
        <h2 id="order-title" className="text-2xl font-semibold tracking-tight">
          Как заказать
        </h2>
        <ol className="mt-4 grid gap-3 md:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title}>
              <Card className="h-full bg-card/80">
                <CardHeader>
                  <span className="mb-2 grid size-8 place-items-center rounded-lg bg-primary font-semibold text-primary-foreground" aria-hidden="true">
                    {index + 1}
                  </span>
                  <CardTitle>
                    <h3>{step.title}</h3>
                  </CardTitle>
                  <CardDescription>{step.text}</CardDescription>
                </CardHeader>
              </Card>
            </li>
          ))}
        </ol>

        <Card className="mt-3 bg-card/80">
          <CardContent className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            <div className="flex gap-3">
              <MapPinIcon className="mt-0.5 size-4 shrink-0 text-primary" />
              <div>
                <h3 className="font-medium">Адрес бара</h3>
                <p className="text-muted-foreground">Алматы, ул. Жандосова, 21 (ориентир — КазПочта)</p>
              </div>
            </div>
            <div className="flex gap-3">
              <PhoneIcon className="mt-0.5 size-4 shrink-0 text-primary" />
              <div>
                <h3 className="font-medium">Телефон</h3>
                <a className="text-muted-foreground underline underline-offset-4" href={`tel:${PHONE.replaceAll(' ', '')}`}>
                  {PHONE}
                </a>
              </div>
            </div>
            {schedules.map(({ title, hours }) => (
              <div key={title} className="flex gap-3">
                <ClockIcon className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <h3 className="font-medium">{title}</h3>
                  <dl className="text-muted-foreground">
                    {hours.map(({ days, time }) => (
                      <div key={days}>
                        <dt className="inline">{days}: </dt>
                        <dd className="inline whitespace-nowrap">{time}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            ))}
            <div className="flex gap-3 md:col-span-2 lg:col-span-4">
              <TruckIcon className="mt-0.5 size-4 shrink-0 text-primary" />
              <div>
                <h3 className="font-medium">Доставка</h3>
                <p className="text-muted-foreground">Только через службы доставки, за счёт покупателя. Детали уточняйте по телефону.</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
