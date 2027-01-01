<template>
	<view class="single-note-page rh-page" :class="themeClass">
		<!-- 指令通道：谱面绘制与发声都在视图层（renderjs），逻辑层只发纯 JSON -->
		<view
			class="rh-bridge"
			:rhcmd="cmd"
			:change:rhcmd="rhEngine.onCmd"
			style="display: none"
		></view>

		<view class="practice-topbar">
			<view class="practice-back" @click="goBack"
				><view class="svg-html" v-html="svgs.back"></view
			></view>
			<text class="practice-topbar-title">节奏训练</text>
			<view class="rh-top-extra" hover-class="rh-press" @click="openGallery">
				<text>拍号图鉴</text>
			</view>
		</view>

		<!-- ============ 舞台：进行中 ============ -->
		<view v-show="stage === 'run'" class="rh-run">
			<view class="rh-hud">
				<view class="rh-hud-meter">
					<view class="rh-badge" id="rhgBadge"></view>
					<view class="rh-hud-names">
						<text class="rh-hud-title">{{ level.title }}</text>
						<text class="rh-hud-sub">{{ meter.name }} · {{ bpm }} BPM</text>
					</view>
				</view>
				<view class="rh-hud-nums">
					<view class="rh-num">
						<text class="rh-num-v">{{ hud.accuracy }}</text>
						<text class="rh-num-k">准确率</text>
					</view>
					<view class="rh-num">
						<text class="rh-num-v">{{ hud.combo }}</text>
						<text class="rh-num-k">连击</text>
					</view>
				</view>
			</view>

			<view class="rh-phase" :class="phase">
				<text>{{ phaseText }}</text>
			</view>

			<!-- 谱带：单线节奏谱，判定线固定在左侧 30% -->
			<view class="rh-stage" id="rhStage" :class="{ blind: mode === 'ear' }">
				<view class="rh-track" id="rhTrack"></view>
				<view class="rh-judge"><view class="rh-judge-cap"></view></view>
				<view class="rh-float" id="rhFloat"></view>
			</view>

			<!-- 拍点呼吸灯：当前拍点亮，分组首拍更重 -->
			<view class="rh-beats">
				<view
					v-for="b in beatDots"
					:key="b.index"
					class="rh-beat"
					:class="{ strong: b.strong }"
				></view>
			</view>

			<!-- 鼓面：整块都是击打区，触摸由视图层直接监听 -->
			<view class="rh-pad-wrap">
				<view class="rh-pad" id="rhPad">
					<view class="rh-pad-ring"></view>
					<view class="rh-pad-core">
						<text class="rh-pad-hint">{{
							phase === "play" ? "击打" : phase === "demo" ? "先听" : "准备"
						}}</text>
					</view>
				</view>
			</view>

			<view class="rh-stop" hover-class="rh-press" @click="stop"><text>停止</text></view>
		</view>

		<!-- ============ 选关：灵动岛 + 多邻国式路径 ============ -->
		<view v-show="stage !== 'run'" class="rh-idle-wrap">
			<!-- 灵动岛：收起只留关键信息，点开才往下长出全部设置 -->
			<view v-show="islandOpen" class="rh-island-mask" @click="closeIsland"></view>
			<view class="rh-island" :class="{ open: islandOpen }">
				<view class="rh-island-bar" hover-class="rh-island-press" @click="toggleIsland">
					<view class="rh-island-sym" id="rhgIsland"></view>
					<view class="rh-island-sum">
						<text class="rh-island-sum-main">{{ modeName }} · {{ bpm }} BPM</text>
						<text class="rh-island-sum-sub">{{ meter.name }} · {{ tempoName }}</text>
					</view>
					<view class="rh-island-dot" :class="{ on: metronome }"></view>
					<view class="rh-island-chev svg-html" v-html="icons.chev"></view>
				</view>

				<!-- 展开时的一次性粒子爆散 -->
				<view class="rh-burst l" :class="{ go: islandOpen }">
					<view v-for="(p, i) in particles.l" :key="i" class="rh-p" :style="p.style"></view>
				</view>
				<view class="rh-burst r" :class="{ go: islandOpen }">
					<view v-for="(p, i) in particles.r" :key="i" class="rh-p" :style="p.style"></view>
				</view>
				<view class="rh-burst b" :class="{ go: islandOpen }">
					<view v-for="(p, i) in particles.b" :key="i" class="rh-p" :style="p.style"></view>
				</view>

				<view class="rh-island-body">
					<view class="rh-isl-block">
						<view class="rh-isl-head">
							<text class="rh-isl-title">拍号</text>
						</view>
						<scroll-view scroll-x class="rh-isl-meters" :show-scrollbar="false">
							<view class="rh-isl-mrow">
								<view
									v-for="(m, i) in meters"
									:key="m.id"
									class="rh-isl-meter"
									:class="{ on: i === meterIdx }"
									hover-class="rh-island-press"
									@click="selectMeter(i)"
								>
									<view class="rh-isl-msym" :id="'rhgm' + i"></view>
									<text class="rh-isl-mname">{{ m.name }}</text>
								</view>
							</view>
						</scroll-view>
					</view>

					<view class="rh-isl-block">
						<view class="rh-isl-head">
							<text class="rh-isl-title">模式</text>
						</view>
						<view class="rh-seg">
							<view
								v-for="m in modes"
								:key="m.id"
								class="rh-seg-item"
								:class="{ on: mode === m.id }"
								hover-class="rh-island-press"
								@click="setMode(m.id)"
							>
								<text>{{ m.name }}</text>
							</view>
						</view>
					</view>

					<view class="rh-isl-block">
						<view class="rh-isl-head">
							<text class="rh-isl-title">速度</text>
						</view>
						<view class="rh-isl-tempo">
							<view class="rh-isl-step" hover-class="rh-island-press" @click="stepBpm(-5)"
								><text>−</text></view
							>
							<view class="rh-isl-bpm">
								<text class="rh-isl-bpm-v">{{ bpm }}</text>
								<text class="rh-isl-bpm-u">BPM</text>
							</view>
							<view class="rh-isl-step" hover-class="rh-island-press" @click="stepBpm(5)"
								><text>+</text></view
							>
						</view>
					</view>

					<view class="rh-isl-pair">
						<view class="rh-isl-tile" hover-class="rh-island-press" @click="toggleMetronome">
							<text class="rh-isl-tile-k">节拍器</text>
							<view class="rh-isl-tile-row">
								<text class="rh-isl-tile-v">{{ metronome ? "开" : "关" }}</text>
								<view class="rh-track-sw" :class="{ on: metronome }"
									><view class="rh-knob"></view
								></view>
							</view>
						</view>
						<view class="rh-isl-tile">
							<text class="rh-isl-tile-k">延迟校准</text>
							<view class="rh-isl-tile-row">
								<view class="rh-offset">
									<view class="rh-offset-btn" @click="stepOffset(-5)"><text>−</text></view>
									<text class="rh-offset-v"
										>{{ offsetMs > 0 ? "+" : "" }}{{ offsetMs }}ms</text
									>
									<view class="rh-offset-btn" @click="stepOffset(5)"><text>+</text></view>
								</view>
							</view>
						</view>
					</view>
				</view>
			</view>

			<scroll-view scroll-y class="rh-idle">
				<view class="rh-path-head">
					<text class="rh-path-title">{{ meter.name }} · 路径</text>
					<text class="rh-path-sub">准确率 ≥ 60% 解锁下一关</text>
				</view>

				<!-- 蜿蜒路径：节点状态 = 已过打勾 / 当前可打 / 未解锁上锁 -->
				<view class="rh-path" :style="{ minHeight: pathMinHeight }">
					<view class="rh-path-line svg-html" v-html="pathSvg"></view>
					<view
						v-for="n in pathNodes"
						:key="n.key"
						class="rh-node-wrap"
						:class="{ on: n.lv === lv && !n.chest }"
						:style="n.style"
					>
						<view v-if="n.lv === lv && !n.chest" class="rh-node-ring"></view>
						<view
							class="rh-node"
							:class="[n.state, { on: n.lv === lv && !n.chest }]"
							hover-class="rh-node-press"
							@click="tapNode(n)"
						>
							<view class="rh-node-face">
								<view
									v-if="n.chest"
									class="rh-node-ico svg-html"
									v-html="icons.star"
								></view>
								<view
									v-else-if="n.state === 'locked'"
									class="rh-node-ico svg-html"
									v-html="icons.lock"
								></view>
								<view
									v-else-if="n.state === 'done'"
									class="rh-node-ico svg-html"
									v-html="icons.check"
								></view>
								<text v-else class="rh-node-num">{{ n.lv }}</text>
							</view>
							<view v-if="n.grade" class="rh-node-star"><text>{{ n.grade }}</text></view>
						</view>
						<view class="rh-node-label" :class="[n.side, { dim: n.state === 'locked' }]">
							<text class="rh-node-title">{{ n.title }}</text>
							<text class="rh-node-sub">{{ n.sub }}</text>
						</view>
					</view>
					<!-- 关卡弹窗：点在哪个节点上，就从哪个节点下方弹出来 -->
					<view
						v-if="popOpen"
						class="rh-pop"
						:class="{ above: popAbove }"
						:style="{ top: popTop, '--pop-ox': popOrigin }"
					>
						<view class="rh-pop-arrow" :style="{ left: popArrowLeft }"></view>
						<view class="rh-burst pop go">
							<view
								v-for="(p, i) in particles.pop"
								:key="i"
								class="rh-p"
								:style="p.style"
							></view>
						</view>
						<view class="rh-pop-head">
							<text class="rh-pop-title">{{ level.title }}</text>
							<view class="rh-pop-pill">
								<view class="rh-pop-pill-i svg-html" v-html="icons.note"></view>
								<text>{{ bpm }}</text>
							</view>
						</view>
						<view class="rh-lv-score" id="rhpNow"></view>
						<view class="rh-pop-btn" hover-class="rh-pop-btn-press" @click="start"
							><text>开始</text></view
						>
					</view>
				</view>
			</scroll-view>

			<view v-show="popOpen" class="rh-pop-mask" @click="closePop"></view>
		</view>

		<!-- ============ 结算：勋章 + 三个数字，逐个弹出并伴随震动 ============ -->
		<view v-if="result" class="rh-mask rh-mask-res" @click="closeResult"></view>
		<view v-if="result" class="rh-sheet rh-res">
			<view class="rh-res-hero" :class="{ in: resStep >= 1 }">
				<view class="rh-medal" :class="'g' + resultGrade.g">
					<text class="rh-medal-g">{{ resultGrade.g }}</text>
				</view>
				<view class="rh-burst medal" :class="{ go: resStep >= 1 }">
					<view
						v-for="(p, i) in particles.medal"
						:key="i"
						class="rh-p"
						:style="p.style"
					></view>
				</view>
			</view>

			<view class="rh-res-head" :class="{ in: resStep >= 2 }">
				<text class="rh-res-title">{{ resVerdict }}</text>
				<text class="rh-res-sub"
					>{{ meter.name }} · {{ level.title }} · {{ bpm }} BPM</text
				>
			</view>

			<view
				v-if="result.expGained > 0"
				class="rh-res-exp"
				:class="{ in: resStep >= 2 }"
			>
				<text>经验 +{{ result.expGained }}</text>
				<text v-if="result.expLevelUp" class="rh-res-exp-tag"
					>升级 Lv.{{ result.expLevelUp }}</text
				>
				<text v-else-if="result.expMeterBonus" class="rh-res-exp-tag"
					>拍号通关奖励</text
				>
			</view>

			<view class="rh-res-stats">
				<view class="rh-res-tile" :class="{ in: resStep >= 3 }">
					<text class="rh-res-v">{{ result.accuracy }}</text>
					<text class="rh-res-u">%</text>
					<text class="rh-res-k">准确率</text>
				</view>
				<view class="rh-res-tile" :class="{ in: resStep >= 4 }">
					<text class="rh-res-v">{{ result.maxCombo }}</text>
					<text class="rh-res-k">最大连击</text>
				</view>
				<view class="rh-res-tile" :class="{ in: resStep >= 5 }">
					<text class="rh-res-v">{{ biasText.v }}</text>
					<text class="rh-res-u">{{ biasText.u }}</text>
					<text class="rh-res-k">平均偏差</text>
				</view>
			</view>

			<view class="rh-res-tip" :class="{ in: resStep >= 6 }">
				<text>{{ resTip }}</text>
			</view>

			<view class="rh-res-actions" :class="{ in: resStep >= 6 }">
				<view class="rh-res-main" hover-class="rh-press" @click="primaryAction">
					<text>{{ primaryLabel }}</text>
				</view>
				<view class="rh-res-links">
					<text v-if="canNext" class="rh-res-link" @click="retry">再来一次</text>
					<text class="rh-res-link" @click="closeResult">返回</text>
				</view>
			</view>
		</view>
		<!-- ============ 拍号图鉴：每种符号都是画出来的 ============ -->
		<view v-if="galleryOpen" class="rh-mask" @click="closeGallery"></view>
		<view v-if="galleryOpen" class="rh-sheet rh-gallery">
			<view class="rh-sheet-head">
				<text class="rh-sheet-title">拍号图鉴</text>
				<view class="rh-sheet-close" hover-class="rh-press" @click="closeGallery"
					><text>关闭</text></view
				>
			</view>
			<scroll-view scroll-y class="rh-gallery-scroll">
				<view class="rh-gallery-grid">
					<view v-for="g in galleryItems" :key="g.id" class="rh-gcell">
						<view class="rh-gsym" :id="'rhg' + g.id"></view>
						<text class="rh-gname">{{ g.name }}</text>
						<text class="rh-gfeel">{{ g.feel }}</text>
					</view>
				</view>
			</scroll-view>
		</view>
	</view>
</template>

<script>
import { pageOptions } from "../../js/rhythm.js";

export default {
	...pageOptions,
};
</script>

<script module="rhEngine" lang="renderjs">
// 视图层：有 document / AudioContext，谱面绘制、发声、判定都在这里
import { RhythmEngine } from "../../js/rhythm-engine.js";

export default {
	created() {
		this.engine = new RhythmEngine();
		this.engine.autoUnlock();
		this.engine.bindPad();
	},
	methods: {
		onCmd(cmd, oldVal, ownerInstance) {
			if (!this.engine || !cmd) return;
			const res = this.engine.onCmd(cmd, oldVal, ownerInstance);
			// 建不起 AudioContext（极老 WebView）：让逻辑层收场，别卡在"进行中"
			if (res && res.startFailed && ownerInstance) {
				ownerInstance.callMethod("onEngine", { type: "phase", phase: "idle" });
			}
		},
	},
};
</script>
