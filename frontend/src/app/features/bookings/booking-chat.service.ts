import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import * as signalR from '@microsoft/signalr';
import { environment } from '@env/environment';
import { AuthService } from '@core/auth/auth.service';
import {
  BookingChatMessage,
  BookingChatFrozen,
  BookingMessageModerated,
  BookingMessagesRead,
  BookingTyping,
} from '@shared/models';

@Injectable({ providedIn: 'root' })
export class BookingChatService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private connection: signalR.HubConnection | null = null;

  getMessages(bookingId: number) {
    return this.http.get<BookingChatMessage[]>(`${environment.apiUrl}/bookings/${bookingId}/messages`);
  }

  reportMessage(bookingId: number, messageId: number, reason?: string) {
    return this.http.post<void>(
      `${environment.apiUrl}/bookings/${bookingId}/messages/${messageId}/report`,
      { reason: reason?.trim() || null },
    );
  }

  async connect(
    bookingId: number,
    handlers: {
      onMessage: (message: BookingChatMessage) => void;
      onChatFrozen: (status: BookingChatFrozen) => void;
      onMessageModerated: (message: BookingMessageModerated) => void;
      onMessagesRead: (read: BookingMessagesRead) => void;
      onTyping: (typing: BookingTyping) => void;
    },
  ): Promise<void> {
    await this.disconnect();

    this.connection = new signalR.HubConnectionBuilder()
      .withUrl(`${environment.apiUrl}/hubs/booking-chat`, {
        accessTokenFactory: () => this.auth.token() ?? '',
      })
      .withAutomaticReconnect()
      .build();

    this.connection.on('ReceiveBookingMessage', handlers.onMessage);
    this.connection.on('ReceiveBookingChatFrozen', handlers.onChatFrozen);
    this.connection.on('ReceiveBookingMessageModerated', handlers.onMessageModerated);
    this.connection.on('ReceiveMessagesRead', handlers.onMessagesRead);
    this.connection.on('ReceiveTyping', handlers.onTyping);
    this.connection.onreconnected(() => {
      void this.connection?.invoke('JoinBooking', bookingId);
    });

    await this.connection.start();
    await this.connection.invoke('JoinBooking', bookingId);
  }

  async send(bookingId: number, message: string): Promise<void> {
    if (!this.connection || this.connection.state !== signalR.HubConnectionState.Connected) {
      throw new Error('Chat connection is not ready yet.');
    }

    await this.connection.invoke('SendMessage', bookingId, message);
  }

  async markRead(bookingId: number): Promise<void> {
    if (!this.connection || this.connection.state !== signalR.HubConnectionState.Connected) return;
    await this.connection.invoke('MarkRead', bookingId);
  }

  async setTyping(bookingId: number, isTyping: boolean): Promise<void> {
    if (!this.connection || this.connection.state !== signalR.HubConnectionState.Connected) return;
    await this.connection.invoke('Typing', bookingId, isTyping);
  }

  async disconnect(): Promise<void> {
    if (!this.connection) return;

    const current = this.connection;
    this.connection = null;
    await current.stop();
  }
}
