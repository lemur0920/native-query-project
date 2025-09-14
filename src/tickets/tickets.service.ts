import { Inject, Injectable } from "@nestjs/common";
import { Pool } from 'mysql2/promise';

@Injectable()
export class TicketsService {
  constructor(@Inject('DATABASE_CONNECTION') private readonly db: Pool) {}

  async createTicket(eventId: number, userId: number, seatNumber: string, price: number): Promise<any> {
    const connection = await this.db.getConnection();
    try {
      // 1. 이벤트의 남은 티켓 수 확인
      // 동시성 문제 취약
      const [rows] = await connection.execute(
        'SELECT availableTickets FROM Events where id = ?',
        [eventId]
      );

      const event = (rows as any)[0];
      if (!event || event.availableTickets <= 0) {
        throw new Error('티켓이 매진되었습니다.');
      }
    
      // 2. 주문 생성 (Order)
      // 동시성 문제 무시하고 순차적 실행
      const [orderResult] = await connection.execute(
        'INSERT INTO Orders (userId, totalAmount) VALUES (?, ?)',
        [userId, price],
      );
      const orderId = (orderResult as any).insertId; // 새로 생성된 행의 기본 키 값

      // 3. 티켓 판매 상태 업데이트 및 orderItem 생성
      // Transaction으로 묶이지 않아 정합성에 취약
      const [updateResult] = await connection.execute(
        'INSERT INTO OrderItems (orderId, ticketId) VALUES (?, (SELECT id FROM Tickets WHERE eventId = ? AND seatNumber = ?))',
        [orderId, eventId, seatNumber],
      )

    } catch (error) {
      // 동시성 문제를 고려하지 않으므로 롤백이 없음
      // 이로 인해 일부 데이터만 업데이트 되는 현상 발생 가능
      throw error;
    }  finally {
      connection.release();
    }
  } 
}