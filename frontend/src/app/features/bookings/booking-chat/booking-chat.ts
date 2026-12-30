import { DatePipe } from '@angular/common';
import { Component, ElementRef, OnDestroy, ViewChild, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { AuthService } from '@core/auth/auth.service';
import { extractError } from '@core/http/http-error';
import { BookingService } from '@features/bookings/booking.service';
import { BookingChatService } from '@features/bookings/booking-chat.service';
import {
  Booking,
  BookingChatFrozen,
  BookingChatMessage,
  BookingMessageModerated,
  BookingMessagesRead,
  BookingTyping,
} from '@shared/models';

@Component({
  selector: 'app-booking-chat',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  template: `
    <div class="page">
      <a class="back" [routerLink]="backLink()">
        <span class="back-icon" aria-hidden="true">&larr;</span>
        Back to bookings
      </a>

      @if (booking(); as b) {
        <header class="head">
          <div>
            <p class="eyebrow">Booking chat</p>
            <h1>{{ b.warehouseTitle }}</h1>
            <p class="muted">
              {{ b.startDate | date: 'dd MMM yyyy' }} to {{ b.endDate | date: 'dd MMM yyyy' }}
              · {{ b.status }}
            </p>
          </div>
          <div class="party">
            <span>Renter: {{ b.renterName || 'Renter' }}</span>
            <span>Owner: {{ b.ownerName || 'Owner' }}</span>
          </div>
        </header>

        <mat-card class="chat-card">
          <mat-card-content>
            @if (error()) {
              <p class="error">{{ error() }}</p>
            }
            @if (connecting()) {
              <p class="muted">Connecting chat...</p>
            }

            <section #messagesPane class="messages" aria-label="Booking messages">
              @if (messages().length === 0 && !loading()) {
                <p class="empty">No messages yet. Start the conversation about this booking.</p>
              }

              @for (m of messages(); track m.id; let i = $index) {
                @if (showDateSeparator(i)) {
                  <div class="date-chip">{{ dateLabel(m.createdAt) }}</div>
                }
                <article
                  class="message"
                  [class.mine]="m.senderId === auth.user()?.id"
                  [class.hidden]="m.isHidden"
                  [class.reportable]="canReport(m) || (m.isReported && m.senderId !== auth.user()?.id)"
                >
                  <p>{{ m.message }}</p>
                  <time>
                    {{ m.createdAt | date: 'shortTime' }}
                    @if (m.senderId === auth.user()?.id) {
                      <span> · {{ deliveryLabel(m) }}</span>
                    }
                  </time>
                  @if (canReport(m)) {
                    <button
                      class="report"
                      type="button"
                      [disabled]="reportingId() === m.id"
                      (click)="reportMessage(m)"
                    >
                      {{ reportingId() === m.id ? 'Reporting...' : 'Report' }}
                    </button>
                  } @else if (m.isReported && m.senderId !== auth.user()?.id) {
                    <span class="reported">Reported</span>
                  }
                </article>
              }
              @if (typingName()) {
                <div class="typing">{{ typingName() }} is typing...</div>
              }
            </section>

            <form class="composer" [formGroup]="form" (ngSubmit)="send(b.id)">
              @if (b.chatFrozen) {
                <p class="freeze-warning">
                  Chat is frozen by admin.
                  @if (b.chatFreezeReason) {
                    <span>{{ b.chatFreezeReason }}</span>
                  }
                </p>
              } @else {
                <div class="composer-field">
                  <mat-form-field appearance="outline">
                    <mat-label>Message</mat-label>
                    <textarea
                      matInput
                      rows="2"
                      maxlength="2000"
                      formControlName="message"
                      placeholder="Write a message about this booking"
                      (input)="onComposerInput(b.id)"
                      (keydown.enter)="sendOnEnter($event, b.id)"
                      (blur)="stopTyping(b.id)"
                    ></textarea>
                  </mat-form-field>
                  @if (messageRequired()) {
                    <p class="field-error">Message is required</p>
                  }
                </div>
                <button mat-flat-button type="submit" [disabled]="sending() || connecting()">
                  {{ sending() ? 'Sending...' : 'Send' }}
                </button>
              }
            </form>
          </mat-card-content>
        </mat-card>
      } @else if (loading()) {
        <p class="muted">Loading chat...</p>
      } @else if (error()) {
        <p class="error">{{ error() }}</p>
      }
    </div>
  `,
  styles: `
    .page {
      max-width: 900px;
      margin: 0 auto;
      padding: 32px 16px 72px;
    }
    .back {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 18px;
      color: var(--gh-accent);
      font-weight: 700;
      text-decoration: none;
    }
    .back-icon {
      display: inline-grid;
      place-items: center;
      width: 24px;
      height: 24px;
      border: 1px solid color-mix(in srgb, var(--gh-accent) 60%, transparent);
      border-radius: 999px;
      font-size: 16px;
      line-height: 1;
    }
    .back:hover .back-icon {
      background: var(--gh-accent-soft);
      transform: translateX(-2px);
    }
    .head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 20px;
      margin-bottom: 20px;
    }
    .eyebrow {
      margin: 0 0 6px;
      color: var(--gh-accent);
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    h1 {
      margin: 0;
      font-size: clamp(2rem, 4vw, 3rem);
      line-height: 1;
    }
    .party {
      display: grid;
      gap: 6px;
      min-width: 220px;
      color: var(--gh-text-muted);
      font-size: 14px;
      text-align: right;
    }
    .chat-card {
      min-height: 460px;
    }
    .messages {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 10px;
      min-height: 260px;
      max-height: 44vh;
      overflow-y: auto;
      padding: 4px 4px 12px;
    }
    .message {
      display: inline-block;
      position: relative;
      width: fit-content;
      min-width: 84px;
      max-width: min(46%, 520px);
      padding: 8px 10px 6px;
      border: 1px solid var(--gh-border-soft);
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.025);
    }
    .date-chip {
      align-self: center;
      margin: 4px 0;
      padding: 4px 10px;
      border: 1px solid var(--gh-border-soft);
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.04);
      color: var(--gh-text-muted);
      font-size: 12px;
      font-weight: 700;
    }
    .message.mine {
      align-self: flex-end;
      border-color: color-mix(in srgb, var(--gh-accent) 35%, transparent);
      background: var(--gh-accent-soft);
    }
    .message time,
    .muted,
    .empty {
      color: var(--gh-text-muted);
    }
    .message p {
      margin: 0;
      font-size: 14px;
      line-height: 1.45;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .message.hidden p {
      color: var(--gh-text-muted);
      font-style: italic;
    }
    .message time {
      display: block;
      margin-top: 3px;
      font-size: 11px;
      line-height: 1.2;
      text-align: right;
    }
    .report,
    .reported {
      position: absolute;
      right: 6px;
      top: 6px;
      z-index: 2;
      display: inline-flex;
      align-items: center;
      min-height: 24px;
      padding: 2px 8px;
      border: 1px solid var(--gh-border-soft);
      border-radius: 999px;
      background: color-mix(in srgb, var(--gh-surface) 92%, black);
      color: var(--gh-text-muted);
      font: inherit;
      font-size: 11px;
      font-weight: 700;
      line-height: 1.2;
      box-shadow: 0 8px 18px rgba(0, 0, 0, 0.24);
      opacity: 0;
      pointer-events: none;
      transform: translateY(-2px);
      transition:
        color 160ms ease,
        opacity 160ms ease,
        transform 160ms ease;
    }
    .report {
      cursor: pointer;
    }
    .message.reportable:hover .report,
    .message.reportable:focus-within .report,
    .message.reportable:hover .reported,
    .message.reportable:focus-within .reported {
      opacity: 1;
      pointer-events: auto;
      transform: translateY(0);
    }
    .report:hover {
      color: var(--gh-accent);
    }
    .reported {
      color: var(--gh-accent);
    }
    .typing {
      width: fit-content;
      max-width: 75%;
      padding: 6px 10px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.04);
      color: var(--gh-text-muted);
      font-size: 12px;
      font-weight: 700;
    }
    .composer {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 12px;
      align-items: start;
      padding-top: 12px;
      border-top: 1px solid var(--gh-border-soft);
    }
    .freeze-warning {
      grid-column: 1 / -1;
      margin: 0;
      padding: 8px 10px;
      border: 1px solid var(--gh-warn-bg);
      border-radius: 8px;
      background: color-mix(in srgb, var(--gh-warn-bg) 22%, transparent);
      color: var(--gh-warn-text);
      font-size: 13px;
      font-weight: 700;
    }
    .composer-field {
      min-width: 0;
    }
    .composer-field mat-form-field {
      width: 100%;
    }
    .field-error {
      margin: -12px 0 0 2px;
      color: var(--gh-error);
      font-size: 12px;
      font-weight: 700;
    }
    .composer button {
      min-width: 110px;
      height: 54px;
    }
    .error {
      color: var(--gh-error);
    }
    @media (max-width: 700px) {
      .head,
      .composer {
        grid-template-columns: 1fr;
      }
      .head {
        flex-direction: column;
      }
      .party {
        text-align: left;
      }
      .message {
        max-width: 100%;
      }
      .composer {
        display: grid;
      }
      .composer button {
        width: 100%;
      }
    }
  `,
})
export class BookingChat implements OnDestroy {
  @ViewChild('messagesPane') private messagesPane?: ElementRef<HTMLElement>;

  private route = inject(ActivatedRoute);
  private bookings = inject(BookingService);
  private chat = inject(BookingChatService);
  private fb = inject(FormBuilder);
  readonly auth = inject(AuthService);

  booking = signal<Booking | null>(null);
  messages = signal<BookingChatMessage[]>([]);
  loading = signal(true);
  connecting = signal(false);
  sending = signal(false);
  error = signal<string | null>(null);
  messageRequired = signal(false);
  typingName = signal<string | null>(null);
  reportingId = signal<number | null>(null);
  private clock = signal(new Date());
  private clockTimer: ReturnType<typeof setInterval> | null = null;
  private typingStopTimer: ReturnType<typeof setTimeout> | null = null;
  private typingHideTimer: ReturnType<typeof setTimeout> | null = null;
  private typingSent = false;

  form = this.fb.nonNullable.group({
    message: ['', [Validators.maxLength(2000)]],
  });

  constructor() {
    this.clockTimer = setInterval(() => this.clock.set(new Date()), 60_000);

    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isFinite(id) || id <= 0) {
      this.error.set('Invalid booking chat.');
      this.loading.set(false);
      return;
    }

    this.load(id);
  }

  ngOnDestroy(): void {
    if (this.clockTimer) clearInterval(this.clockTimer);
    if (this.typingStopTimer) clearTimeout(this.typingStopTimer);
    if (this.typingHideTimer) clearTimeout(this.typingHideTimer);
    const bookingId = this.booking()?.id;
    if (bookingId && this.typingSent) void this.chat.setTyping(bookingId, false);
    void this.chat.disconnect();
  }

  backLink(): string {
    return this.auth.user()?.role === 'Owner' ? '/owner/bookings' : '/bookings';
  }

  showDateSeparator(index: number): boolean {
    const current = this.messages()[index];
    if (!current) return false;
    if (index === 0) return true;

    const previous = this.messages()[index - 1];
    return this.dateKey(current.createdAt) !== this.dateKey(previous.createdAt);
  }

  dateLabel(value: string): string {
    const date = this.startOfDay(new Date(value));
    const today = this.startOfDay(this.clock());
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);

    if (date.getTime() === today.getTime()) return 'Today';
    if (date.getTime() === yesterday.getTime()) return 'Yesterday';

    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
  }

  deliveryLabel(message: BookingChatMessage): string {
    if (message.readAt) return 'Read';
    if (message.deliveredAt) return 'Delivered';
    return 'Sent';
  }

  canReport(message: BookingChatMessage): boolean {
    return message.senderId !== this.auth.user()?.id && !message.isHidden && !message.isReported;
  }

  reportMessage(message: BookingChatMessage): void {
    if (!this.canReport(message)) return;

    const reason = prompt('Why are you reporting this message?');
    if (reason === null) return;

    this.reportingId.set(message.id);
    this.error.set(null);
    this.chat.reportMessage(message.bookingId, message.id, reason).subscribe({
      next: () => {
        this.messages.update((list) =>
          list.map((item) => (item.id === message.id ? { ...item, isReported: true } : item)),
        );
        this.reportingId.set(null);
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.reportingId.set(null);
      },
    });
  }

  onComposerInput(bookingId: number): void {
    this.messageRequired.set(false);
    const message = this.form.controls.message.value.trim();
    if (!message) {
      this.stopTyping(bookingId);
      return;
    }

    if (!this.typingSent) {
      this.typingSent = true;
      void this.chat.setTyping(bookingId, true);
    }

    if (this.typingStopTimer) clearTimeout(this.typingStopTimer);
    this.typingStopTimer = setTimeout(() => this.stopTyping(bookingId), 1200);
  }

  stopTyping(bookingId: number): void {
    if (this.typingStopTimer) {
      clearTimeout(this.typingStopTimer);
      this.typingStopTimer = null;
    }

    if (!this.typingSent) return;
    this.typingSent = false;
    void this.chat.setTyping(bookingId, false);
  }

  sendOnEnter(event: Event, bookingId: number): void {
    const keyboardEvent = event as KeyboardEvent;
    if (keyboardEvent.shiftKey) return;

    keyboardEvent.preventDefault();
    this.send(bookingId);
  }

  send(bookingId: number): void {
    if (this.booking()?.chatFrozen) {
      this.error.set('This chat is frozen by admin.');
      return;
    }

    const message = this.form.controls.message.value.trim();
    if (!message) {
      this.messageRequired.set(true);
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.sending.set(true);
    this.error.set(null);
    this.messageRequired.set(false);
    this.stopTyping(bookingId);
    this.chat
      .send(bookingId, message)
      .then(() => {
        this.form.reset({ message: '' });
        this.form.markAsPristine();
        this.form.markAsUntouched();
        this.messageRequired.set(false);
        this.sending.set(false);
      })
      .catch((e) => {
        this.error.set(e?.message || 'Could not send this message.');
        this.sending.set(false);
      });
  }

  private load(id: number): void {
    this.loading.set(true);
    this.connecting.set(true);
    this.error.set(null);

    this.bookings.getOne(id).subscribe({
      next: (booking) => {
        this.booking.set(booking);
        this.chat.getMessages(id).subscribe({
          next: (messages) => {
            this.messages.set(messages);
            this.loading.set(false);
            this.scrollToLatest();
            this.openLiveConnection(id);
          },
          error: (e) => {
            this.error.set(extractError(e));
            this.loading.set(false);
            this.connecting.set(false);
          },
        });
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.loading.set(false);
        this.connecting.set(false);
      },
    });
  }

  private openLiveConnection(id: number): void {
    this.chat
      .connect(id, {
        onMessage: (message) => {
          this.messages.update((list) =>
            list.some((existing) => existing.id === message.id) ? list : [...list, message],
          );
          this.scrollToLatest(true);
          if (message.senderId !== this.auth.user()?.id) void this.chat.markRead(id);
        },
        onChatFrozen: (status) => this.applyChatFrozen(status),
        onMessageModerated: (message) => this.applyModeratedMessage(message),
        onMessagesRead: (read) => this.applyReadReceipt(read),
        onTyping: (typing) => this.applyTyping(typing),
      })
      .then(() => {
        this.connecting.set(false);
        void this.chat.markRead(id);
      })
      .catch((e) => {
        this.error.set(e?.message || 'Live chat connection failed.');
        this.connecting.set(false);
      });
  }

  private applyReadReceipt(read: BookingMessagesRead): void {
    if (read.messageIds.length === 0) return;
    const ids = new Set(read.messageIds);
    this.messages.update((list) =>
      list.map((message) =>
        ids.has(message.id) ? { ...message, readAt: read.readAt, deliveredAt: message.deliveredAt ?? read.readAt } : message,
      ),
    );
  }

  private applyModeratedMessage(updated: BookingMessageModerated): void {
    this.messages.update((list) =>
      list.map((message) =>
        message.id === updated.id
          ? {
              ...message,
              message: updated.message,
              isHidden: updated.isHidden,
              isReported: updated.isReported,
            }
          : message,
      ),
    );
  }

  private applyChatFrozen(status: BookingChatFrozen): void {
    this.booking.update((booking) =>
      booking
        ? {
            ...booking,
            chatFrozen: status.isFrozen,
            chatFreezeReason: status.reason ?? null,
          }
        : booking,
    );
    if (status.isFrozen) this.stopTyping(status.bookingId);
  }

  private applyTyping(typing: BookingTyping): void {
    if (typing.userId === this.auth.user()?.id) return;
    if (this.typingHideTimer) clearTimeout(this.typingHideTimer);

    if (!typing.isTyping) {
      this.typingName.set(null);
      return;
    }

    this.typingName.set(typing.userName || 'User');
    this.scrollToLatest(true);
    this.typingHideTimer = setTimeout(() => this.typingName.set(null), 1800);
  }

  private scrollToLatest(smooth = false): void {
    requestAnimationFrame(() => {
      const pane = this.messagesPane?.nativeElement;
      if (!pane) return;

      pane.scrollTo({
        top: pane.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto',
      });
    });
  }

  private dateKey(value: string): string {
    const date = new Date(value);
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  }

  private startOfDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }
}
