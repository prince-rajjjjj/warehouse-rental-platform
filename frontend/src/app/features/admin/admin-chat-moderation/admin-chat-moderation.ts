import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { forkJoin } from 'rxjs';
import { AdminService } from '@features/admin/admin.service';
import { extractError } from '@core/http/http-error';
import { AdminChatReport } from '@shared/models';

@Component({
  selector: 'app-admin-chat-moderation',
  imports: [DatePipe, RouterLink, MatButtonModule, MatCardModule],
  template: `
    <div class="page">
      <header class="header">
        <div>
          <p class="eyebrow">Admin control</p>
          <h1>Chat moderation</h1>
          <p class="subtitle">Review reported booking messages and hide unsafe content.</p>
        </div>
        <div class="header-actions">
          <a mat-stroked-button routerLink="/admin">Review listings</a>
          <button mat-stroked-button type="button" (click)="load()" [disabled]="loading() || busyId()">
            Refresh
          </button>
        </div>
      </header>

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }

      <section class="stats" aria-label="Moderation summary">
        <mat-card>
          <mat-card-content>
            <strong>{{ totalReports() }}</strong>
            <span>Total reports</span>
          </mat-card-content>
        </mat-card>
        <mat-card>
          <mat-card-content>
            <strong>{{ pendingReports() }}</strong>
            <span>Waiting review</span>
          </mat-card-content>
        </mat-card>
        <mat-card>
          <mat-card-content>
            <strong>{{ hiddenReports() }}</strong>
            <span>Hidden messages</span>
          </mat-card-content>
        </mat-card>
        <mat-card>
          <mat-card-content>
            <strong>{{ reviewedReports() }}</strong>
            <span>Reviewed</span>
          </mat-card-content>
        </mat-card>
      </section>

      <div class="toolbar">
        <button
          mat-stroked-button
          type="button"
          [class.active]="!includeReviewed()"
          (click)="setReviewed(false)"
        >
          Pending only
        </button>
        <button
          mat-stroked-button
          type="button"
          [class.active]="includeReviewed()"
          (click)="setReviewed(true)"
        >
          Include reviewed
        </button>
      </div>

      @if (loading()) {
        <p class="muted">Loading reports...</p>
      } @else if (reports().length === 0) {
        <mat-card class="empty">
          <mat-card-content>
            <h2>No reported messages</h2>
            <p class="muted">Reports from renter and owner booking chats will appear here.</p>
          </mat-card-content>
        </mat-card>
      } @else {
        <div class="list">
          @for (item of reports(); track item.messageId) {
            <mat-card class="report-card" [class.reviewed]="item.reviewedAt">
              <mat-card-content>
                <div class="card-head">
                  <div>
                    <h2>{{ item.warehouseTitle }}</h2>
                    <p class="muted">
                      Booking #{{ item.bookingId }} · {{ item.warehouseCity }} · sent
                      {{ item.createdAt | date: 'dd MMM yyyy, h:mm a' }}
                    </p>
                  </div>
                  <span class="status" [class.hidden]="item.isHidden">
                    {{
                      item.isHidden
                        ? 'Hidden'
                        : item.isAutoFlagged
                          ? 'Auto flagged'
                          : item.reviewedAt
                            ? 'Reviewed'
                            : 'Reported'
                    }}
                  </span>
                </div>

                <div class="message-box">
                  <p>{{ item.message }}</p>
                </div>

                <dl class="facts">
                  <div>
                    <dt>Sender</dt>
                    <dd>{{ item.senderName }} · {{ item.senderRole }}</dd>
                  </div>
                  <div>
                    <dt>Reported by</dt>
                    <dd>{{ item.isAutoFlagged ? 'Auto moderation' : item.reportedByName || 'User' }}</dd>
                  </div>
                  <div>
                    <dt>Reported on</dt>
                    <dd>{{ item.reportedAt | date: 'dd MMM yyyy, h:mm a' }}</dd>
                  </div>
                </dl>

                @if (item.reportReason) {
                  <p class="reason"><strong>Reason:</strong> {{ item.reportReason }}</p>
                }
                @if (item.moderationNote) {
                  <p class="reason"><strong>Admin note:</strong> {{ item.moderationNote }}</p>
                }
                @if (item.chatFrozen) {
                  <p class="freeze-state">
                    Chat frozen
                    @if (item.chatFreezeReason) {
                      <span>{{ item.chatFreezeReason }}</span>
                    }
                  </p>
                }
              </mat-card-content>

              <mat-card-actions>
                @if (!item.reviewedAt) {
                  <button mat-flat-button [disabled]="busyId() === item.messageId" (click)="moderate(item, true)">
                    Hide message
                  </button>
                  <button mat-button [disabled]="busyId() === item.messageId" (click)="moderate(item, false)">
                    Mark reviewed
                  </button>
                } @else {
                  <span class="muted">Reviewed {{ item.reviewedAt | date: 'dd MMM yyyy, h:mm a' }}</span>
                }
                @if (item.chatFrozen) {
                  <button mat-button [disabled]="busyId() === item.messageId" (click)="setChatFrozen(item, false)">
                    Unfreeze chat
                  </button>
                } @else {
                  <button mat-button [disabled]="busyId() === item.messageId" (click)="setChatFrozen(item, true)">
                    Freeze chat
                  </button>
                }
              </mat-card-actions>
            </mat-card>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .page {
      padding: 32px 16px 72px;
      max-width: 1080px;
      margin: 0 auto;
    }
    .header {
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
    h1,
    h2,
    p {
      margin: 0;
    }
    h1 {
      font-size: clamp(2rem, 4vw, 3rem);
      font-weight: 800;
    }
    h2 {
      font-size: 20px;
    }
    .subtitle,
    .muted {
      color: var(--gh-text-muted);
    }
    .subtitle {
      margin-top: 8px;
    }
    .header-actions,
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 10px;
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
      margin-bottom: 18px;
    }
    .stats mat-card-content {
      display: grid;
      gap: 8px;
    }
    .stats strong {
      color: var(--gh-accent);
      font-size: clamp(1.5rem, 2.4vw, 2.25rem);
      line-height: 1;
    }
    .stats span {
      color: var(--gh-text-muted);
      font-size: 13px;
    }
    .toolbar {
      justify-content: flex-start;
      margin-bottom: 18px;
    }
    .toolbar .active {
      border-color: var(--gh-accent);
      color: var(--gh-accent);
    }
    .list {
      display: grid;
      gap: 16px;
    }
    .report-card {
      padding: 8px;
    }
    .report-card.reviewed {
      opacity: 0.86;
    }
    .card-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 14px;
    }
    .status {
      flex: 0 0 auto;
      border-radius: 999px;
      padding: 4px 10px;
      background: var(--gh-warn-bg);
      color: var(--gh-warn-text);
      font-size: 12px;
      font-weight: 700;
    }
    .status.hidden {
      background: var(--gh-bad-bg);
      color: var(--gh-bad-text);
    }
    .freeze-state {
      margin-top: 10px;
      border: 1px solid var(--gh-warn-bg);
      border-radius: 8px;
      padding: 8px 10px;
      background: color-mix(in srgb, var(--gh-warn-bg) 18%, transparent);
      color: var(--gh-warn-text);
      font-weight: 700;
    }
    .message-box {
      margin-bottom: 14px;
      border: 1px solid var(--gh-border-soft);
      border-radius: 8px;
      padding: 12px;
      background: rgba(255, 255, 255, 0.025);
    }
    .message-box p {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .facts {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
      margin: 0 0 12px;
    }
    .facts div {
      border: 1px solid var(--gh-border-soft);
      border-radius: 8px;
      padding: 10px;
    }
    dt {
      color: var(--gh-text-muted);
      font-size: 12px;
    }
    dd {
      margin: 4px 0 0;
      font-weight: 700;
    }
    .reason {
      margin-top: 10px;
      color: var(--gh-text-muted);
    }
    .error {
      color: var(--gh-error);
    }
    .empty {
      max-width: 560px;
    }
    @media (max-width: 780px) {
      .header,
      .card-head {
        flex-direction: column;
      }
      .header-actions {
        justify-content: flex-start;
      }
      .facts {
        grid-template-columns: 1fr;
      }
      .stats {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    @media (max-width: 520px) {
      .stats {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class AdminChatModeration {
  private service = inject(AdminService);

  reports = signal<AdminChatReport[]>([]);
  summaryReports = signal<AdminChatReport[]>([]);
  loading = signal(true);
  error = signal<string | null>(null);
  busyId = signal<number | null>(null);
  includeReviewed = signal(false);

  totalReports = computed(() => this.summaryReports().length);
  pendingReports = computed(() => this.summaryReports().filter((item) => !item.reviewedAt).length);
  hiddenReports = computed(() => this.summaryReports().filter((item) => item.isHidden).length);
  reviewedReports = computed(() => this.summaryReports().filter((item) => item.reviewedAt).length);

  constructor() {
    this.load();
  }

  setReviewed(includeReviewed: boolean): void {
    if (this.includeReviewed() === includeReviewed) return;
    this.includeReviewed.set(includeReviewed);
    this.load();
  }

  moderate(item: AdminChatReport, hide: boolean): void {
    const note = prompt(hide ? 'Why should this message be hidden?' : 'Add an optional review note');
    if (note === null) return;

    this.busyId.set(item.messageId);
    this.error.set(null);
    this.service.moderateChatMessage(item.messageId, hide, note).subscribe({
      next: (updated) => {
        this.summaryReports.update((list) =>
          list.map((report) => (report.messageId === updated.messageId ? updated : report)),
        );
        if (this.includeReviewed()) {
          this.reports.update((list) =>
            list.map((report) => (report.messageId === updated.messageId ? updated : report)),
          );
        } else {
          this.reports.update((list) =>
            list.filter((report) => report.messageId !== updated.messageId),
          );
        }
        this.busyId.set(null);
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.busyId.set(null);
      },
    });
  }

  setChatFrozen(item: AdminChatReport, freeze: boolean): void {
    const reason = freeze ? prompt('Why should this booking chat be frozen?') : '';
    if (reason === null) return;

    this.busyId.set(item.messageId);
    this.error.set(null);

    const request = freeze
      ? this.service.freezeChat(item.bookingId, reason)
      : this.service.unfreezeChat(item.bookingId);

    request.subscribe({
      next: (status) => {
        const update = (report: AdminChatReport) =>
          report.bookingId === status.bookingId
            ? {
                ...report,
                chatFrozen: status.isFrozen,
                chatFreezeReason: status.reason ?? null,
              }
            : report;

        this.reports.update((list) => list.map(update));
        this.summaryReports.update((list) => list.map(update));
        this.busyId.set(null);
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.busyId.set(null);
      },
    });
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      reports: this.service.getChatReports(this.includeReviewed()),
      summaryReports: this.service.getChatReports(true),
    }).subscribe({
      next: ({ reports, summaryReports }) => {
        this.reports.set(reports);
        this.summaryReports.set(summaryReports);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(extractError(e));
        this.loading.set(false);
      },
    });
  }
}
