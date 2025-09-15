import { Test, TestingModule } from "@nestjs/testing";
import { TicketsService } from "./tickets.service"
import { ResultSetHeader, RowDataPacket } from "mysql2/promise";

describe('TicketsService', () => {
  let service: TicketsService;
  let mockDb: { getConnection: jest.Mock };

  beforeEach(async () => {
    // mockDb 객체 생성
    mockDb = {
      getConnection: jest.fn(() => ({
        execute: jest.fn(),
        beginTransaction: jest.fn(),
        commit: jest.fn(),
        rollback: jest.fn(),
        release: jest.fn(),
      })),
    };

    const module: TestingModule = await Test.createTestingModule({
        providers: [
          TicketsService,
          // 실제 데이터베이스 연결 대신 mockDb 객체 주입
          {
            provide: 'DATABASE_CONNECTION',
            useValue: mockDb,
          },
        ],
    }).compile();

    service = module.get<TicketsService>(TicketsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // #1. 성공적으로 티켓 발급하는 시나리오
  it('should successfully create a ticket when available', async () => {
    const mockConnection = mockDb.getConnection()

    // 1단계: 티켓 수 확인 쿼리 반환값 설정
    mockConnection.execute.mockResolvedValueOnce([[{ availableTickets: 10 }] as RowDataPacket[]]);

    // 2단계: 주문 생성 쿼리 반환값 설정
    mockConnection.execute.mockResolvedValueOnce([{ insertId: 101 } as ResultSetHeader]);

    // 3~4단계: 티켓 및 주문 아이템 업데이트 쿼리 반환값 설정
    mockConnection.execute.mockResolvedValueOnce([{ affectedRows: 1 } as ResultSetHeader]);
    mockConnection.execute.mockResolvedValueOnce([{ insertId: 201 } as ResultSetHeader]);

    // 5단계: 티켓 재고 감소 쿼리 반환값 설정
    mockConnection.execute.mockResolvedValueOnce([{ affectedRows: 1 } as ResultSetHeader]);

    const result = await service.createTicket(1, 10, 'A1', 50000);

    expect(result.message).toBe('티켓이 성공적으로 발급되었습니다.');
    expect(result.orderId).toBe(101);
  });

  // #2. 티켓이 매진되어 발급 실패
  it('should throw an error if tickets are sold out', async () => {
    const mockConnection = mockDb.getConnection();

    // 1단계: 티켓 수 확인 쿼리 반환값 설정 (재고 없음)
    mockConnection.execute.mockResolvedValueOnce([[{ availableTickets: 0 }] as RowDataPacket[]]);

    await expect(service.createTicket(1, 10, 'A1', 50000)).rejects.toThrow('티켓이 매진되었습니다.');
  })
})