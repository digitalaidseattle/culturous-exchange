/**
 *  PlanGenerator.ts
 *
 *  @copyright 2025 Digital Aid Seattle
 *
 */

import { v4 as uuid } from 'uuid';

import { planEvaluator } from './planEvaluator';
import { GenerationSettings, generatePlan } from './planGeneration';
import { CEGroupService } from '../group/ceGroupService';
import { CETimeWindowService } from '../time/ceTimeWindowService';
import { Group, Plan } from '../../api/types';
import { MAX_GROUP_SIZE } from '../../constants';
import { CEPlanDao } from '../../api/cePlanDao';
import { CEPlacementService } from '../cePlacementService';
import { CEPlanService } from './cePlanService';
import { PlanProgressListener } from './planProgress';

class PlanGenerator {
  private static instance: PlanGenerator;

  static getInstance() {
    if (!PlanGenerator.instance) {
      PlanGenerator.instance = new PlanGenerator();
    }
    return PlanGenerator.instance;
  }

  groupService: CEGroupService;
  timeWindowService: CETimeWindowService;
  planService: CEPlanService;

  constructor() {
    this.groupService = CEGroupService.getInstance();
    this.timeWindowService = CETimeWindowService.getInstance();
    this.planService = CEPlanService.getInstance();
  }

  /**
   * Builds the groups for a plan and saves them. The grouping itself is done by generatePlan,
   * which the New Plan window also runs to preview the result. `onProgress` is told how the
   * clearing of the old groups, the grouping and the saving are getting along (see planProgress).
   */
  async run(plan: Plan, options: GenerationSettings = {}, onProgress?: PlanProgressListener): Promise<Plan> {
    const cleaned = await this.emptyPlan(plan, onProgress)

    onProgress?.({ step: 'grouping', done: 0, total: 1 });
    const generated = generatePlan(cleaned.placements, {
      maxGroupSize: plan.group_size ?? MAX_GROUP_SIZE,
      optimizationStyle: plan.optimization_style,
      ...options
    }, cleaned.id);
    cleaned.groups = generated.groups;
    cleaned.placements = generated.placements;

    const evaluatedPlan = await planEvaluator.evaluate(cleaned); // to update country counts
    onProgress?.({ step: 'grouping', done: 1, total: 1 });
    const finalPlan = await this.planService.save(evaluatedPlan, onProgress);
    return finalPlan;
  }

  async emptyPlan(plan: Plan, onProgress?: PlanProgressListener): Promise<Plan> {
    const planDao = CEPlanDao.getInstance();

    const total = plan.placements.length + plan.groups.length;
    let done = 0;
    const cleared = () => onProgress?.({ step: 'clearing', done: ++done, total });
    onProgress?.({ step: 'clearing', done, total });

    for (const placement of plan.placements) {
      await CEPlacementService.getInstance().updatePlacement(plan.id!, placement.student_id, { group_id: null });
      placement.group_id = undefined;
      cleared();
    }

    for (const group of plan.groups) {
      // TODO check if there is a batch delete
      await this.groupService.deleteGroup(group);
      cleared();
    }

    // requery the plan
    const emptied = await planDao.getById(plan.id!);
    if (!emptied) {
      throw new Error(`Cannot find plan: ${plan.id}!`);
    } else {
      return emptied;
    }
  }

  async createGroups(plan: Plan, nCount: number): Promise<Group[]> {
    const groups: Group[] = [];
    for (let groupNo = 1; groupNo <= nCount; groupNo++) {
      const group = {
        id: uuid(),
        plan_id: plan.id,
        name: `Group ${groupNo}`,
        country_count: 0,
        time_windows: [],
        placements: []
      } as Group;
      group.time_windows = this.groupService.createDefaultTimewindows(group);
      groups.push(group);
    }
    return groups;
  }

}

export { PlanGenerator };
