import { Test, TestingModule } from '@nestjs/testing';
import { PriscriptionController } from './priscription.controller';
import { PriscriptionService } from './priscription.service';

describe('PriscriptionController', () => {
  let controller: PriscriptionController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PriscriptionController],
      providers: [PriscriptionService],
    }).compile();

    controller = module.get<PriscriptionController>(PriscriptionController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
