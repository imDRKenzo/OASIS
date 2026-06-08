import { Module } from '@nestjs/common';
import { AccountablePersonsService } from './accountable-persons.service';
import { AccountablePersonsController } from './accountable-persons.controller';

@Module({
  controllers: [AccountablePersonsController],
  providers: [AccountablePersonsService],
})
export class AccountablePersonsModule {}
