import { Test, TestingModule } from '@nestjs/testing';
import { PriscriptionService } from './priscription.service';

describe('PriscriptionService', () => {
  let service: PriscriptionService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PriscriptionService],
    }).compile();

    service = module.get<PriscriptionService>(PriscriptionService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
