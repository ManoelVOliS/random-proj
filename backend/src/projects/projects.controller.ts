import { Controller, Get, Post, Patch, Param, Query, Body } from '@nestjs/common';
import { ProjectsService } from './projects.service';

@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get('stats')
  getStats() {
    return this.projectsService.getOrCreateStats();
  }

  @Get('roll')
  roll(@Query('duration') duration?: string, @Query('reroll') reroll?: string) {
    return this.projectsService.roll(duration, reroll === 'true');
  }

  @Post(':id/accept')
  accept(@Param('id') id: string) {
    return this.projectsService.accept(id);
  }

  @Get('active')
  getActive() {
    return this.projectsService.getActive();
  }

  @Patch(':id/note')
  updateNote(@Param('id') id: string, @Body('outcomeNote') outcomeNote: string) {
    return this.projectsService.updateNote(id, outcomeNote || '');
  }

  @Post(':id/finish')
  finish(
    @Param('id') id: string,
    @Body()
    body: {
      outcomeNote?: string;
      docDone?: boolean;
      linkedinDone?: boolean;
      instagramDone?: boolean;
    },
  ) {
    return this.projectsService.finish(id, body || {});
  }

  @Get('history')
  getHistory() {
    return this.projectsService.getHistory();
  }
}
