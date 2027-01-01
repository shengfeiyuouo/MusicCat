<template>
	<!-- eslint-disable vue/no-v-text-v-html-on-component -->
	<view class="index-page" :class="[themeClass, { 'sb-push': sideBarOpen }]">
		<!-- 顶栏：头像、品牌与快捷图标 -->
		<view class="header">
			<view
				class="left"
				:class="{ 'identity-hidden': headIdentityHidden }"
				@click="toggleSideBar"
			>
				<view class="portrait-box">
					<view class="portrait">
						<image
							v-if="avatarSrc"
							class="avatar-img"
							:src="avatarSrc"
							mode="aspectFill"
							@error="onAvatarError"
						/>
						<!-- eslint-disable-next-line vue/no-v-text-v-html-on-component -->
						<view v-else class="portrait-svg" v-html="avatarSvg"></view>
					</view>
					<view v-if="frameSvg" class="portrait-frame" v-html="frameSvg"></view>
				</view>
				<view class="message">
					<view class="name">
						<text class="name-text">{{ profile.nickname }}</text>
					</view>
					<view class="grade">
						<text class="grade-lv">Lv.{{ profile.level }}</text>
						<text class="grade-dot">·</text>
						<text class="grade-title">{{ profile.title }}</text>
					</view>
				</view>
			</view>
			<view class="right">
				<view class="header-icons">
					<view
						class="header-icon"
						:class="{ hide: headerHidden.includes(1) }"
						@click="openMessages"
					>
						<view class="svg-html" v-html="svgs.idx2"></view>
					</view>
				</view>
			</view>
		</view>

		<!-- 头像飞行坐标探针：App 端逻辑层没有 DOM，位置交给视图层 renderjs 实测后回传 -->
		<view
			class="hero-probe"
			:hcmd="heroCmd"
			:change:hcmd="heroFx.measure"
			style="display: none"
		></view>

		<!-- 蓝牙 MIDI 发声桥：逻辑层收到音符后把纯数据传给视图层 renderjs 播放 -->
		<view
			class="midi-audio-probe"
			:sndcmd="midiSoundCmd"
			:change:sndcmd="midiFx.onCmd"
			style="display: none"
		></view>

		<!-- 共享元素过渡层：头像+昵称在顶栏与资料卡之间飞行 -->
		<view v-if="heroFlying" class="identity-hero">
			<view class="hero-avatar" :style="heroAvatarStyle">
				<image
					v-if="avatarSrc"
					class="avatar-img"
					:src="avatarSrc"
					mode="aspectFill"
					@error="onAvatarError"
				/>
				<!-- eslint-disable-next-line vue/no-v-text-v-html-on-component -->
				<view v-else class="hero-avatar-svg" v-html="avatarSvg"></view>
			</view>
			<text class="hero-name" :style="heroNameStyle">{{ profile.nickname }}</text>
		</view>

		<!-- 页面容器 -->
		<view
			class="pages-container"
			@touchstart.passive="onSwipeStart"
			@touchend.passive="onSwipeEnd"
			@touchcancel.passive="onSwipeCancel"
		>
			<view class="page page1" v-show="currentPage === 0">
				<view class="page-inner hm-page">
					<!-- MIDI 设备卡片：左侧钢琴立体剪影 + 右侧蓝牙连接状态/设备名/实时按键 -->
					<view class="midi-card">
						<view class="midi-piano">
							<image class="midi-img" src="/static/midi-cat-piano.png" mode="widthFix" />
						</view>
						<view class="midi-info">
							<block v-if="midi.connected">
								<text class="midi-status">蓝牙已连接</text>
								<text class="midi-name">{{ midi.name }}</text>
								<text v-if="midi.lastNote" class="midi-note">最近按键：{{ midi.lastNote }}</text>
								<view class="midi-actions">
									<text class="midi-switch" @click.stop="openMidiManager">管理设备</text>
									<text class="midi-switch" @click.stop="openMidiDebug">调试</text>
									<text class="midi-disconnect" @click.stop="disconnectMidi">断开</text>
								</view>
							</block>
							<block v-else>
								<text class="midi-status off">{{ midiStatusText }}</text>
								<view
									class="midi-name midi-name--idle"
									hover-class="midi-name--press"
									:hover-stay-time="80"
									@click.stop="openMidiManager"
								>
									<text>连接蓝牙 MIDI 键盘</text>
								</view>
								<text class="midi-idle-desc">打开键盘蓝牙后搜索，支持 BLE-MIDI 标准设备</text>
							</block>
						</view>
					</view>

					<!-- 卡片一：参照「健康体征」——圆形图标 + 粗标题 + 2×2 数据网格 + 底部横幅 -->
					<view class="hm-card">
						<view class="hm-head">
							<view class="hm-round-ico"><text>♪</text></view>
							<text class="hm-title">学习数据</text>
						</view>
						<view class="hm-stat-grid">
							<view class="hm-stat">
								<text class="hm-stat-v">{{ practiceTotal }}</text>
								<text class="hm-stat-l">已答题数 ›</text>
							</view>
							<view class="hm-stat">
								<text class="hm-stat-v">{{ practiceAccuracy }}%</text>
								<text class="hm-stat-l">正确率 ›</text>
							</view>
							<view class="hm-stat">
								<text class="hm-stat-v">{{ streakDays }}</text>
								<text class="hm-stat-l">连续学习天数 ›</text>
							</view>
							<view class="hm-stat">
								<text class="hm-stat-v">{{ weeklyRate }}%</text>
								<text class="hm-stat-l">本周完成率 ›</text>
							</view>
						</view>
						<view class="hm-banner" @click="onNavClick(1)">
							<view class="hm-banner-ico"><text>♪</text></view>
							<text class="hm-banner-txt">继续上次的识谱练习</text>
							<text class="hm-banner-arrow">›</text>
						</view>
					</view>

					<!-- 卡片二：参照「健康研究」——粗标题 + 横向滑动卡片 + 底部说明（滑动安全区：卡片内滑动不触发切页） -->
					<view class="hm-card swipe-safe" @touchstart.stop @touchmove.stop @touchend.stop>
						<text class="hm-title hm-title--plain">常用工具</text>
						<scroll-view class="hm-scroll" scroll-x>
							<view class="hm-slide" @click="onNavClick(1)">
								<text class="hm-slide-t">识谱练习</text>
								<text class="hm-slide-d">暂无数据</text>
								<view class="hm-slide-logo"><text>♪</text><text class="hm-slide-brand">乐理猫</text></view>
							</view>
							<view class="hm-slide" @click="openTool('节拍器')">
								<text class="hm-slide-t">节拍器</text>
								<text class="hm-slide-d">暂无数据</text>
								<view class="hm-slide-logo"><text>♩</text><text class="hm-slide-brand">乐理猫</text></view>
							</view>
							<view class="hm-slide" @click="openTool('音符字典')">
								<text class="hm-slide-t">音符字典</text>
								<text class="hm-slide-d">暂无数据</text>
								<view class="hm-slide-logo"><text>♬</text><text class="hm-slide-brand">乐理猫</text></view>
							</view>
							<view class="hm-slide" @click="openTool('空白五线谱')">
								<text class="hm-slide-t">谱纸模板</text>
								<text class="hm-slide-d">暂无数据</text>
								<view class="hm-slide-logo"><text>♭</text><text class="hm-slide-brand">乐理猫</text></view>
							</view>
						</scroll-view>
					</view>

					<!-- 卡片三：参照「健康研究」——粗标题 + 横向滑动卡片 + 底部说明（滑动安全区：卡片内滑动不触发切页） -->
					<view class="hm-card swipe-safe" @touchstart.stop @touchmove.stop @touchend.stop>
						<text class="hm-title hm-title--plain">推荐</text>
						<scroll-view class="hm-scroll" scroll-x>
							<view class="hm-slide" @click="openCourse('音阶')">
								<text class="hm-slide-t">音阶入门</text>
								<text class="hm-slide-d">暂无数据</text>
								<view class="hm-slide-logo"><text>♪</text><text class="hm-slide-brand">乐理猫</text></view>
							</view>
							<view class="hm-slide" @click="onNavClick(1)">
								<text class="hm-slide-t">识谱小测</text>
								<text class="hm-slide-d">暂无数据</text>
								<view class="hm-slide-logo"><text>♩</text><text class="hm-slide-brand">乐理猫</text></view>
							</view>
						</scroll-view>
						<text class="hm-note">课程与练习内容仅供学习参考，不构成学习评估依据，循序渐进更有效。</text>
					</view>
				</view>
			</view>
			<view class="page page2" v-show="currentPage === 1">
				<view class="page-inner mine-home">
					<!-- 个人资料卡 -->
					<view class="profile-card">
						<view class="profile-head">
						<view
							class="profile-avatar-box"
							:class="{ 'identity-hidden': cardIdentityHidden }"
						>
							<view class="profile-avatar" @click="openAvatarSheet">
								<image
									v-if="avatarSrc"
									class="avatar-img"
									:src="avatarSrc"
									mode="aspectFill"
									@error="onAvatarError"
								/>
								<!-- eslint-disable-next-line vue/no-v-text-v-html-on-component -->
								<view v-else class="profile-avatar-svg" v-html="avatarSvg"></view>
							</view>
							<view
								v-if="frameSvg"
								class="profile-avatar-frame"
								v-html="frameSvg"
							></view>
						</view>
							<view class="profile-info">
								<text
									class="profile-name"
									:class="{ 'identity-hidden': cardIdentityHidden }"
									>{{ profile.nickname }}</text
								>
								<view
									class="growth-hit"
									hover-class="growth-hit--press"
									:hover-stay-time="80"
									@click="openExpLog"
								>
									<view class="growth-track">
										<view
											class="growth-fill"
											:style="{
												width: growthShown + '%',
												transition: growthAnimOn
													? 'width 1s cubic-bezier(0.3, 0, 0.42, 1.18)'
													: 'none',
											}"
										>
											<view class="growth-thumb"></view>
										</view>
									</view>
									<view class="growth-row">
										<text class="growth-text"
											>{{ profile.title }}　经验 {{ profile.growth }} / {{ profile.maxGrowth }}</text
										>
										<text class="growth-more">经验记录 ›</text>
									</view>
								</view>
							</view>
						</view>
						<view class="profile-stats">
							<view class="profile-stat">
								<view class="stat-badge level-badge">
									<view class="svg-html" v-html="svgs.idx4"></view>
								</view>
								<view class="stat-text">
									<text class="stat-value">Lv.{{ profile.level }}</text>
									<text class="stat-label">等级</text>
								</view>
							</view>
						</view>
					</view>

					<view class="section-head">
						<text class="section-title">学习记录</text>
						<text class="section-sub">坚持每一天</text>
					</view>

					<!-- 最近14天学习情况 -->
					<view class="study-card">
						<text class="study-card-title">最近14天学习情况</text>
						<view class="study-grid">
							<view
								v-for="day in recentDays"
								:key="day.key"
								class="study-day"
							>
								<view
									class="study-day-box"
									:class="{ studied: day.studied, today: day.isToday }"
								>
									<text>{{ day.day }}</text>
								</view>
								<text class="study-day-week">{{ day.week }}</text>
							</view>
						</view>
						<view class="study-metrics">
							<view class="study-metric">
								<text class="study-metric-num">{{ streakDays }}</text>
								<text class="study-metric-label">连续学习天数</text>
							</view>
							<view class="study-metric-divider"></view>
							<view class="study-metric">
								<text class="study-metric-num">{{ weeklyRate }}<text class="study-metric-unit">%</text></text>
								<text class="study-metric-label">本周完成率</text>
							</view>
						</view>
					</view>

				</view>
			</view>
			<view class="page page3" v-show="currentPage === 2">
				<view class="page-inner practice-home">
					<!-- 练习统计 -->
					<view class="stats-card">
						<text class="stats-title">练习统计</text>
						<view class="stats-row">
							<view class="stats-item">
								<text class="stats-value">{{ practiceTotal }}</text>
								<text class="stats-label">练习数量</text>
							</view>
							<view class="stats-item">
								<text class="stats-value">{{ practiceSessions }}</text>
								<text class="stats-label">练习场次</text>
							</view>
							<view class="stats-item">
								<text class="stats-value">{{ practiceAccuracy }}<text class="stats-unit">%</text></text>
								<text class="stats-label">准确率</text>
							</view>
						</view>
					</view>

					<view class="practice-list">
						<!-- 单音练习 -->
						<view class="practice-card">
							<view class="practice-card-head">
								<view class="practice-icon practice-icon--note">
									<view class="svg-html" v-html="svgs.idx5"></view>
								</view>
								<view class="practice-card-info">
									<text class="practice-card-title">单音练习</text>
									<text class="practice-card-desc">学习识别五线谱上的音符位置</text>
								</view>
							</view>
							<view class="practice-card-actions">
								<view class="practice-start" @click="startSinglePractice"><text>开始练习</text></view>
								<view class="practice-gear" @click="openPracticeSettings('单音练习')">
									<view class="svg-html" v-html="svgs.idx6"></view>
								</view>
							</view>
						</view>

						<!-- 错题本 -->
						<view class="practice-card" @click="openPractice('错题本')">
							<view class="practice-card-head">
								<view class="practice-icon practice-icon--wrong">
									<view class="svg-html" v-html="svgs.idx7"></view>
								</view>
								<view class="practice-card-info">
									<view class="practice-card-title-row">
										<text class="practice-card-title">错题本</text>
										<text v-if="wrongCount" class="practice-card-badge">{{ wrongCount }}</text>
									</view>
									<text class="practice-card-desc">巩固错题，提高准确率</text>
								</view>
							</view>
							<view class="practice-card-actions">
								<view class="practice-start"><text>开始练习</text></view>
							</view>
						</view>

						<!-- 自定义练习 -->
						<view class="practice-card" @click="openPractice('自定义练习')">
							<view class="practice-card-head">
								<view class="practice-icon practice-icon--custom">
									<view class="svg-html" v-html="svgs.idx8"></view>
								</view>
								<view class="practice-card-info">
									<text class="practice-card-title">自定义练习</text>
									<text class="practice-card-desc">自由选择练习范围和方式</text>
								</view>
							</view>
							<view class="practice-card-actions">
								<view class="practice-start"><text>开始练习</text></view>
							</view>
						</view>

						<!-- 听音训练 -->
						<view class="practice-card" @click="openPractice('听音训练')">
							<view class="practice-card-head">
								<view class="practice-icon practice-icon--listen">
									<view class="svg-html" v-html="svgs.idx9"></view>
								</view>
								<view class="practice-card-info">
									<text class="practice-card-title">听音训练</text>
									<text class="practice-card-desc">根据播放的音频识别音符</text>
								</view>
							</view>
							<view class="practice-card-actions">
								<view class="practice-start"><text>开始练习</text></view>
							</view>
						</view>
					</view>
				</view>
			</view>
			<view class="page page4" v-show="currentPage === 3">
				<view class="page-inner">
					<view class="section-head">
						<text class="section-title">所有工具</text>
					</view>
					<view class="toolbox-grid">
						<view
							v-for="tool in toolboxTools"
							:key="tool.name"
							class="toolbox-tile"
							hover-class="toolbox-tile-press"
							:hover-stay-time="80"
							@click="openTool(tool.name)"
						>
							<view class="toolbox-tile-icon"
								><view
									class="svg-html"
									v-html="svgs[tool.icon]"
								></view
							></view
						>
							<text class="toolbox-tile-name">{{
								tool.name
							}}</text>
							<text class="toolbox-tile-desc">{{
								tool.desc
							}}</text>
						</view>
					</view>
				</view>
			</view>
		</view>

		<!-- 底部导航栏 -->
		<view
			class="mainNav"
			:navseq="navMeasureSeq"
			:change:navseq="navFx.measure"
		>
			<view
				class="mainNav-list lggc"
				@touchstart="onNavDragStart"
				@touchmove.prevent="onNavDragMove"
				@touchend="onNavDragEnd"
				@touchcancel="onNavDragEnd"
			>
				<view
					v-for="(item, index) in navItems"
					:key="item.label"
					class="mainNav-item"
					:class="{ active: (navDragging ? navPreview : activeNav) === index }"
					@click.stop="onNavTap(index)"
				>
					<view class="icon">
						<!-- eslint-disable-next-line vue/no-v-text-v-html-on-component -->
						<view
							class="icon-img icon-default"
							v-html="defaultIcons[item.icon]"
						></view>
						<view
							class="icon-img icon-active"
							v-html="activeIcons[item.icon]"
						></view>
					</view>
					<text class="nav-text">{{ item.label }}</text>
				</view>
				<view
					class="mainNav-bar"
					:class="{ dragging: navDragging }"
					:style="[barStyle, barWidth]"
				></view>
			</view>
		</view>

		<!-- 更多卡片：遮罩负责"点弹层以外的地方关闭"（App 端无 document 监听可用） -->
		<view
			v-if="moreOpen"
			class="more-mask"
			@click="toggleMoreCard"
		></view>
		<view class="moreCard" :class="{ 'moreCard--open': moreOpen }">
			<view class="more-card-inner"></view>
		</view>

		<!-- 侧边栏 -->
		<view
			class="sideBar-overlay"
			:class="{ active: sideBarOpen }"
			@click="onSideOverlayTap"
			@touchstart.passive="onSideCloseSwipeStart"
			@touchend.passive="onSideCloseSwipeEnd"
			@touchcancel.passive="onSideCloseSwipeCancel"
		></view>
		<view
			class="sideBar"
			:class="{ open: sideBarOpen }"
			@touchstart.passive="onSideCloseSwipeStart"
			@touchend.passive="onSideCloseSwipeEnd"
			@touchcancel.passive="onSideCloseSwipeCancel"
		>
			<!-- 侧边栏列表：父级不能加 .prevent —— 它会连子元素的合成 click 一起吞掉，
			     真机上表现为「除了退出/主题，其余点了没反应」 -->
			<view
				class="sideBar-list"
				@touchstart="vibrate(8)"
				@touchend="vibrate(12)"
			>
				<view class="sideBar-item">
					<view
						class="side-bar-exit"
						@click.stop="openExitConfirm"
						@touchend.prevent.stop="openExitConfirm"
					>
						<view class="svg-html" v-html="svgs.idx11"></view>
					</view>
					<view
						class="side-bar-theme"
						@click.stop="toggleTheme"
						@touchend.prevent.stop="toggleTheme"
					>
						<!-- 日间：小太阳 / 深夜：月牙 / 奶牛猫：猫脸
						     icon-sun/icon-moon/icon-cat 必须留在宿主上（svg 提取成字符串时丢了，
						     缺了它们旋转/缩放动画与显隐全失配）；
						     透明度同时用内联样式兜底（App 端 CSS 未必命中 v-html 内部） -->
						<view
							class="svg-html icon-sun"
							:style="{ opacity: themeMode === 0 ? 1 : 0 }"
							v-html="svgs.idx12"
						></view>
						<view
							class="svg-html icon-moon"
							:style="{ opacity: themeMode === 1 ? 1 : 0 }"
							v-html="svgs.idx13"
						></view>
						<view
							class="svg-html icon-cat"
							:style="{ opacity: themeMode === 2 ? 1 : 0 }"
							v-html="svgs.theme_cat"
						></view>
					</view>
					<view class="svg-html" v-html="svgs.idx14"></view>
				</view>
				<view class="sideBar-item">
					<view
						class="side-link"
						hover-class="side-link-press"
						:hover-stay-time="0"
						@click="openTool('账号与安全')"
					>
						<view class="svg-html" v-html="svgs.idx15"></view>
						<text class="side-text">账号与安全</text>
					</view>
					<view
						class="side-link"
						hover-class="side-link-press"
						:hover-stay-time="0"
						@click="onMineAction('云处理')"
					>
						<view class="svg-html" v-html="svgs.idx16"></view>
						<text class="side-text">云处理</text>
					</view>
					<view
						class="side-link"
						hover-class="side-link-press"
						:hover-stay-time="0"
						@click="openTool('存储')"
					>
						<view class="svg-html" v-html="svgs.idx30"></view>
						<text class="side-text">存储</text>
					</view>
					<view
						class="side-link"
						hover-class="side-link-press"
						:hover-stay-time="0"
						@click="onMineAction('待定')"
					>
						<view class="svg-html" v-html="svgs.idx19"></view>
						<text class="side-text">待定</text>
					</view>
					<view
						class="side-link"
						hover-class="side-link-press"
						:hover-stay-time="0"
						@click="onMineAction('待定')"
					>
						<view class="svg-html" v-html="svgs.idx19"></view>
						<text class="side-text">待定</text>
					</view>
				</view>
				<view class="sideBar-item">
					<view
						class="side-link"
						hover-class="side-link-press"
						:hover-stay-time="0"
						@click="onMineAction('分享')"
					>
						<view class="svg-html" v-html="svgs.idx20"></view>
						<text class="side-text">分享</text>
					</view>
					<view
						class="side-link"
						hover-class="side-link-press"
						:hover-stay-time="0"
						@click="onMineAction('使用文档')"
					>
						<view class="svg-html" v-html="svgs.idx21"></view>
						<text class="side-text">使用文档</text>
					</view>
					<view
						class="side-link"
						hover-class="side-link-press"
						:hover-stay-time="0"
						@click="openTool('开发者模式')"
					>
						<view class="svg-html" v-html="svgs.idx22"></view>
						<text class="side-text">开发者模式</text>
					</view>
					<view
						class="side-link"
						hover-class="side-link-press"
						:hover-stay-time="0"
						@click="openTool('设置')"
					>
						<view class="svg-html" v-html="svgs.idx23"></view>
						<text class="side-text">设置</text>
					</view>
					<view
						class="side-link"
						hover-class="side-link-press"
						:hover-stay-time="0"
						@click="openTool('关于')"
					>
						<view class="svg-html" v-html="svgs.idx24"></view>
						<text class="side-text">关于</text>
					</view>
				</view>
			</view>
		</view>

		<!-- 退出确认弹窗 -->
		<view
			class="exit-mask"
			:class="{ show: exitConfirmOpen }"
			@click="cancelExit"
		></view>
		<view class="exit-dialog" :class="{ show: exitConfirmOpen }">
			<view class="exit-dialog-icon">
				<view class="svg-html" v-html="svgs.idx25"></view>
			</view>
			<text class="exit-dialog-title">要退出乐理猫吗？</text>
			<text class="exit-dialog-desc"
				>退出后当前的练习进度会结束，学习记录已保存在本机。</text
			>
			<view class="exit-dialog-actions">
				<view class="exit-dialog-btn ghost" @click="cancelExit"
					><text class="btn-label">取消</text></view
				>
				<view class="exit-dialog-btn danger" @click="confirmExit"
					><text class="btn-label">退出</text></view
				>
			</view>
		</view>

		<!-- 更换头像弹层 -->
		<view
			class="avatar-mask"
			:class="{ show: avatarSheetOpen }"
			@click="closeAvatarSheet"
		></view>
		<view class="avatar-sheet" :class="{ show: avatarSheetOpen }">
			<view class="avatar-sheet-handle"></view>
			<view v-if="avatarSheetMode === 'menu'" class="avatar-menu">
				<view class="avatar-option" @click="showPresetGrid">
					<view class="avatar-option-icon">
						<view class="svg-html" v-html="svgs.idx26"></view>
					</view>
					<text class="avatar-option-name">选择默认头像</text>
					<text class="avatar-chev">›</text>
				</view>
				<view class="avatar-option" @click="pickFromCamera">
					<view class="avatar-option-icon">
						<view class="svg-html" v-html="svgs.idx27"></view>
					</view>
					<text class="avatar-option-name">拍照</text>
					<text class="avatar-chev">›</text>
				</view>
				<view class="avatar-option" @click="pickFromAlbum">
					<view class="avatar-option-icon">
						<view class="svg-html" v-html="svgs.idx28"></view>
					</view>
					<text class="avatar-option-name">从相册上传</text>
					<text class="avatar-chev">›</text>
				</view>
			</view>
			<view v-else class="avatar-preset">
				<text class="avatar-preset-title">选择默认头像</text>
				<view class="avatar-grid">
					<view
						v-for="name in avatarPresets"
						:key="name"
						class="avatar-cell"
						:class="{ active: isPresetActive(name) }"
						@click="pickPreset(name)"
					>
						<image
							class="avatar-cell-img"
							:src="'/static/' + name + '.png'"
							mode="aspectFill"
						/>
					</view>
				</view>
			</view>
			<view class="avatar-cancel" @click="closeAvatarSheet">
				<text class="avatar-cancel-text">取消</text>
			</view>
		</view>

		<!-- 经验记录弹层：点资料卡经验条打开 -->
		<view
			class="exp-mask"
			:class="{ show: expLogOpen }"
			@click="closeExpLog"
		></view>
		<view class="exp-sheet" :class="{ show: expLogOpen }">
			<view class="avatar-sheet-handle"></view>
			<view class="exp-head">
				<text class="exp-title">经验记录</text>
				<text class="exp-sub"
					>Lv.{{ profile.level }} {{ profile.title }} · 累计 {{ expLogTotal }} 经验</text
				>
			</view>
			<view v-if="expLogList.length" class="exp-list">
				<view
					v-for="(item, idx) in expLogList"
					:key="idx"
					class="exp-item"
				>
					<view class="exp-item-main">
						<text class="exp-item-label">{{ item.label }}</text>
						<text class="exp-item-time">{{ formatExpLogTime(item.t) }}</text>
					</view>
					<text class="exp-item-amt">+{{ item.amount }}</text>
				</view>
			</view>
			<view v-else class="exp-empty">
				<text class="exp-empty-title">还没有经验记录</text>
				<text class="exp-empty-desc"
					>之后练习节奏、阅读课程、每日打卡获得的经验会记在这里</text
				>
			</view>
			<view class="avatar-cancel exp-close" @click="closeExpLog">
				<text class="avatar-cancel-text">关闭</text>
			</view>
		</view>

		<!-- 已退出画面 -->
		<view v-if="exited" class="exit-screen">
			<image class="exit-screen-logo" src="/static/app-icon.png" mode="aspectFit"></image>
			<text class="exit-screen-title">已退出乐理猫</text>
			<text class="exit-screen-desc"
				>练习记录已保存在本机，下次打开接着学。</text
			>
			<view class="exit-screen-btn" @click="enterAgain"
				><text class="btn-label">重新进入</text></view
			>
			<text class="exit-screen-hint">也可以直接关闭当前标签页</text>
		</view>

		<!-- 主题圆形扩散：新主题底色从触点铺开，内容保持原位（样式见 css/index.css .theme-reveal） -->
		<view
			v-if="revealOn"
			class="theme-reveal"
			:class="{ go: revealGo }"
			:style="revealStyle"
		></view>
	</view>
</template>
<script>
import { pageOptions } from "../../js/index.js";

// 用对象字面量承接外部配置，确保 SFC 编译器能正常挂载模板 render
export default {
	...pageOptions,
};
</script>

<script module="heroFx" lang="renderjs">
// 头像/昵称飞行的坐标实测（视图层才有 DOM）。
// 逻辑层只发一个 {seq, dir} 的指令，这里量完 4 个元素的位置/字号回传，
// 动画本身仍由逻辑层的 style + CSS transition 驱动。
export default {
	methods: {
		measure(cmd, oldCmd, ownerInstance) {
			if (!cmd || !cmd.seq) return;
			if (typeof document === "undefined" || !ownerInstance) return;
			const seq = cmd.seq;
			const dir = cmd.dir;
			let tries = 0;

			const read = () => {
				try {
					const q = (s) => document.querySelector(s);
					const headAvatar = q(".header .left .portrait");
					const headName = q(".header .left .name-text");
					const cardAvatar = q(".page2 .profile-avatar");
					const cardName = q(".page2 .profile-name");
					const fs = (el) => parseFloat(getComputedStyle(el).fontSize) || 0;
					const vh = window.innerHeight || document.documentElement.clientHeight || 0;

					// 顶栏一直在，必须有；
					const a = headAvatar && headAvatar.getBoundingClientRect();
					const n = headName && headName.getBoundingClientRect();
					if (!a || !a.width || !n) return null;

					// 资料卡：进入「我的」时必须在视口内（否则降级，避免负坐标乱飞）；
					// 离开时 page2 可能已经 v-show 隐藏，量不到就交给逻辑层用上一次的缓存坐标
					let b = null;
					let cn = null;
					if (cardAvatar && cardName) {
						b = cardAvatar.getBoundingClientRect();
						cn = cardName.getBoundingClientRect();
						if (!b.width || (vh && (b.top < 0 || b.bottom > vh))) b = null;
					}
					if (dir === "in" && !b) return null;

					return {
						headAvatar: { left: a.left, top: a.top, width: a.width, height: a.height },
						headName: { left: n.left, top: n.top, fontSize: fs(headName) },
						cardAvatar: b ? { left: b.left, top: b.top, width: b.width, height: b.height } : null,
						cardName: b && cn ? { left: cn.left, top: cn.top, fontSize: fs(cardName) } : null,
					};
				} catch (e) {
					return null;
				}
			};

			// App 端视图层布局比逻辑层晚一两帧，量到 0 宽就下一帧重试（约 320ms 上限）
			const tick = () => {
				const m = read();
				if (m || ++tries > 18) {
					try {
						ownerInstance.callMethod("onHeroMeasure", { seq, dir, m });
					} catch (e) {}
					return;
				}
				setTimeout(tick, 16);
			};
			requestAnimationFrame(tick);
		},
	},
};
</script>

<script module="navFx" lang="renderjs">
// 运行在视图层 webview（有真实 DOM）：实测导航各项位置回传逻辑层。
// App 端逻辑层没有 DOM，按窗口宽度换算在不同机型上有偏差，
// 实测一次就能拿到高亮泡的精确 x/宽。
export default {
	methods: {
		measure(seq, oldSeq, ownerInstance) {
			if (seq === oldSeq) return;
			if (typeof document === "undefined") return;
			try {
				const items = document.querySelectorAll(".mainNav-item");
				const bar = document.querySelector(".mainNav-bar");
				if (!items.length || !bar || !ownerInstance) return;
				const parentRect = items[0].parentElement.getBoundingClientRect();
				const baseLeft = parseFloat(getComputedStyle(bar).left) || 0;
				const rects = [];
				for (let i = 0; i < items.length; i++) {
					const r = items[i].getBoundingClientRect();
					rects.push({
						x: r.left - parentRect.left - baseLeft,
						w: r.width,
					});
				}
				ownerInstance.callMethod("onNavMetricsMeasured", rects);
			} catch (e) {}
		},
	},
};
</script>

<script module="midiFx" lang="renderjs">
// 蓝牙 MIDI 音符在视图层发声：逻辑层只传纯数据，不直接碰 AudioContext。
import { PianoBridge } from "../../js/piano-bridge.js";

export default {
	created() {
		this.bridge = new PianoBridge();
	},
	methods: {
		onCmd(cmd) {
			if (!cmd || !this.bridge) return;
			if (cmd.action === "init") this.bridge.init(cmd.base);
			else if (cmd.action === "sample") this.bridge.receiveSample(cmd.name, cmd.b64);
			else if (cmd.action === "play")
				this.bridge.play(cmd.midi, cmd.freq, cmd.volume || 0.62);
			else if (cmd.action === "release") this.bridge.release(cmd.midi);
			else if (cmd.action === "close") this.bridge.close();
		},
	},
};
</script>

