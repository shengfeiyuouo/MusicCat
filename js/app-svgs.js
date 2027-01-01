// 模板里的内联 <svg> 在 App 端会被编译器丢弃（uni-app app-vue 不支持模板 svg 标签），
// 统一改成字符串 + v-html 动态注入，H5 与 App 表现一致。
// 这些字符串由模板原样搬出，颜色/class/宽高都保留在标签上。
const APP_SVGS = {
	idx28: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 32 32" fill="none">
							<rect
								x="4"
								y="6"
								width="24"
								height="20"
								rx="3"
								stroke="currentColor"
								stroke-width="2.1"
							/>
							<path
								d="M4 21L11 15L17 20L21 17L28 22"
								stroke="currentColor"
								stroke-width="2.1"
								stroke-linejoin="round"
							/>
						</svg>`,
	idx27: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 32 32" fill="none">
							<path
								d="M4 10.5C4 9.1 5.1 8 6.5 8H11L12.8 5.5H19.2L21 8H25.5C26.9 8 28 9.1 28 10.5V24C28 25.4 26.9 26.5 25.5 26.5H6.5C5.1 26.5 4 25.4 4 24V10.5Z"
								stroke="currentColor"
								stroke-width="2.1"
								stroke-linejoin="round"
							/>
							<circle cx="16" cy="17" r="5" stroke="currentColor" stroke-width="2.1" />
						</svg>`,
	idx26: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 32 32" fill="none">
							<circle cx="10" cy="10" r="3" stroke="currentColor" stroke-width="2" />
							<circle cx="22" cy="10" r="3" stroke="currentColor" stroke-width="2" />
							<circle cx="10" cy="22" r="3" stroke="currentColor" stroke-width="2" />
							<circle cx="22" cy="22" r="3" stroke="currentColor" stroke-width="2" />
						</svg>`,
	idx25: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none">
					<path
						d="M23.9917 6H6V42H24"
						stroke="#ff5850"
						stroke-width="4"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
					<path
						d="M33 33L42 24L33 15"
						stroke="#ff5850"
						stroke-width="4"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
					<path
						d="M16 23.9917H42"
						stroke="#ff5850"
						stroke-width="4"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				</svg>`,
	idx24: `<svg style="width:100%;height:100%;display:block"
							width="6.0747vw"
							height="6.0747vw"
							viewBox="0 0 48 48"
							fill="none"
						>
							<path
								d="M24 44C29.5228 44 34.5228 41.7614 38.1421 38.1421C41.7614 34.5228 44 29.5228 44 24C44 18.4772 41.7614 13.4772 38.1421 9.85786C34.5228 6.23858 29.5228 4 24 4C18.4772 4 13.4772 6.23858 9.85786 9.85786C6.23858 13.4772 4 18.4772 4 24C4 29.5228 6.23858 34.5228 9.85786 38.1421C13.4772 41.7614 18.4772 44 24 44Z"
								fill="#7BA05B"
								stroke="#7BA05B"
								stroke-width="4"
								stroke-linejoin="round"
							/>
							<path
								fill-rule="evenodd"
								clip-rule="evenodd"
								d="M24 11C25.3807 11 26.5 12.1193 26.5 13.5C26.5 14.8807 25.3807 16 24 16C22.6193 16 21.5 14.8807 21.5 13.5C21.5 12.1193 22.6193 11 24 11Z"
								fill="#FFF"
							/>
							<path
								d="M24.5 34V20H23.5H22.5"
								stroke="#FFF"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
							<path
								d="M21 34H28"
								stroke="#FFF"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>`,
	idx23: `<svg style="width:100%;height:100%;display:block"
							width="6.0747vw"
							height="6.0747vw"
							viewBox="0 0 48 48"
							fill="none"
						>
							<path
								d="M18.2838 43.1713C14.9327 42.1736 11.9498 40.3213 9.58787 37.867C10.469 36.8227 11 35.4734 11 34.0001C11 30.6864 8.31371 28.0001 5 28.0001C4.79955 28.0001 4.60139 28.01 4.40599 28.0292C4.13979 26.7277 4 25.3803 4 24.0001C4 21.9095 4.32077 19.8938 4.91579 17.9995C4.94381 17.9999 4.97188 18.0001 5 18.0001C8.31371 18.0001 11 15.3138 11 12.0001C11 11.0488 10.7786 10.1493 10.3846 9.35011C12.6975 7.1995 15.5205 5.59002 18.6521 4.72314C19.6444 6.66819 21.6667 8.00013 24 8.00013C26.3333 8.00013 28.3556 6.66819 29.3479 4.72314C32.4795 5.59002 35.3025 7.1995 37.6154 9.35011C37.2214 10.1493 37 11.0488 37 12.0001C37 15.3138 39.6863 18.0001 43 18.0001C43.0281 18.0001 43.0562 17.9999 43.0842 17.9995C43.6792 19.8938 44 21.9095 44 24.0001C44 25.3803 43.8602 26.7277 43.594 28.0292C43.3986 28.01 43.2005 28.0001 43 28.0001C39.6863 28.0001 37 30.6864 37 34.0001C37 35.4734 37.531 36.8227 38.4121 37.867C36.0502 40.3213 33.0673 42.1736 29.7162 43.1713C28.9428 40.752 26.676 39.0001 24 39.0001C21.324 39.0001 19.0572 40.752 18.2838 43.1713Z"
								fill="#707070"
								stroke="#707070"
								stroke-width="4"
								stroke-linejoin="round"
							/>
							<path
								d="M24 31C27.866 31 31 27.866 31 24C31 20.134 27.866 17 24 17C20.134 17 17 20.134 17 24C17 27.866 20.134 31 24 31Z"
								fill="#FFF"
								stroke="#FFF"
								stroke-width="4"
								stroke-linejoin="round"
							/>
						</svg>`,
	idx22: `<svg style="width:100%;height:100%;display:block"
							width="6.0747vw"
							height="6.0747vw"
							viewBox="0 0 48 48"
							fill="none"
						>
							<path
								d="M30.4417 5C32.406 5 34.265 5.44776 35.9207 6.24607L32.7172 9.42668C30.8706 11.2601 30.8706 14.2327 32.7172 16.0661C34.5638 17.8995 37.5578 17.8995 39.4044 16.0661L42.2571 13.2337C42.7379 14.5558 43 15.9818 43 17.4685C43 24.3547 37.3775 29.937 30.4417 29.937C28.7825 29.937 27.1985 29.6176 25.7486 29.0373L13.07 41.6253C11.2238 43.4582 8.2307 43.4582 6.38459 41.6253C4.53847 39.7924 4.53847 36.8207 6.38459 34.9877L18.9523 22.5099C18.2651 20.9684 17.8834 19.2627 17.8834 17.4685C17.8834 10.5823 23.5059 5 30.4417 5Z"
								fill="#ff3b32"
								stroke="#ff3b32"
								stroke-width="4"
								stroke-linejoin="round"
							/>
						</svg>`,
	idx21: `<svg style="width:100%;height:100%;display:block"
							width="6.0747vw"
							height="6.0747vw"
							viewBox="0 0 48 48"
						>
							<rect
								x="4"
								y="15"
								width="40"
								height="26"
								rx="2"
								fill="#36c85a"
								stroke="#36c85a"
								stroke-width="4"
								stroke-linejoin="round"
							/>
							<path
								d="M24 7L16 15H32L24 7Z"
								fill="#36c85a"
								stroke="#36c85a"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
							<path
								d="M12 24H30"
								stroke="#FFF"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
							<path
								d="M12 32H20"
								stroke="#FFF"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>`,
	idx20: `<svg style="width:100%;height:100%;display:block"
							width="6.0747vw"
							height="6.0747vw"
							viewBox="0 0 48 48"
							fill="none"
						>
							<path
								d="M28 6H42V20"
								stroke="#7BA05B"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
							<path
								d="M42 29.4737V39C42 40.6569 40.6569 42 39 42H9C7.34315 42 6 40.6569 6 39V9C6 7.34315 7.34315 6 9 6L18 6"
								stroke="#7BA05B"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
							<path
								d="M25.7998 22.1999L41.0998 6.8999"
								stroke="#7BA05B"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>`,
	idx19: `<svg style="width:100%;height:100%;display:block"
							width="6.0747vw"
							height="6.0747vw"
							viewBox="0 0 48 48"
							fill="none"
						>
							<path
								d="M42 18V40C42 41.1046 41.1046 42 40 42H8C6.89543 42 6 41.1046 6 40V18"
								stroke="#999"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
							<path
								d="M6 8C6 6.89543 6.89543 6 8 6H40C41.1046 6 42 6.89543 42 8V18H6V8Z"
								fill="#999"
								stroke="#999"
								stroke-width="4"
								stroke-linejoin="round"
							/>
							<path
								fill-rule="evenodd"
								clip-rule="evenodd"
								d="M12 14C13.1046 14 14 13.1046 14 12C14 10.8954 13.1046 10 12 10C10.8954 10 10 10.8954 10 12C10 13.1046 10.8954 14 12 14Z"
								fill="#FFF"
							/>
							<path
								fill-rule="evenodd"
								clip-rule="evenodd"
								d="M18 14C19.1046 14 20 13.1046 20 12C20 10.8954 19.1046 10 18 10C16.8954 10 16 10.8954 16 12C16 13.1046 16.8954 14 18 14Z"
								fill="#FFF"
							/>
							<path
								fill-rule="evenodd"
								clip-rule="evenodd"
								d="M24 14C25.1046 14 26 13.1046 26 12C26 10.8954 25.1046 10 24 10C22.8954 10 22 10.8954 22 12C22 13.1046 22.8954 14 24 14Z"
								fill="#FFF"
							/>
						</svg>`,
	idx18: `<svg style="width:100%;height:100%;display:block"
							width="6.0747vw"
							height="6.0747vw"
							viewBox="0 0 48 48"
							fill="none"
						>
							<path
								d="M23.9986 5L17.8856 17.4776L4 19.4911L14.0589 29.3251L11.6544 43L23.9986 36.4192L36.3454 43L33.9586 29.3251L44 19.4911L30.1913 17.4776L23.9986 5Z"
								fill="#fd8714"
								stroke="#fd8714"
								stroke-width="4"
								stroke-linejoin="round"
							/>
						</svg>`,
	idx17: `<svg style="width:100%;height:100%;display:block"
							width="6.0747vw"
							height="6.0747vw"
							viewBox="0 0 48 48"
							fill="none"
						>
							<path
								d="M8 44L8 6C8 4.89543 8.89543 4 10 4H38C39.1046 4 40 4.89543 40 6V44L24 35.7273L8 44Z"
								fill="#fec553"
								stroke="#fec553"
								stroke-width="4"
								stroke-linejoin="round"
							/>
							<path
								d="M23.9497 13.9497L23.9497 25.9497"
								stroke="#FFF"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
							<path
								d="M17.9497 19.9497L29.9497 19.9497"
								stroke="#FFF"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>`,
	idx16: `<svg style="width:100%;height:100%;display:block"
							width="6.0747vw"
							height="6.0747vw"
							viewBox="0 0 48 48"
							fill="none"
						>
							<path
								d="M12 33C8.66666 33 4 31.5 4 25.5C4 18.5 11 17 13 17C14 13.5 16 8 24 8C31 8 34 12 35 15.5C35 15.5 44 16.5 44 25C44 31 40 33 36 33"
								stroke="#7BA05B"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
							<path
								d="M18 33L24 38L32 28"
								stroke="#7BA05B"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>`,
	idx15: `<svg style="width:100%;height:100%;display:block"
							width="6.0747vw"
							height="6.0747vw"
							viewBox="0 0 48 48"
							fill="none"
						>
							<path
								d="M42 8H6C4.89543 8 4 8.89543 4 10V38C4 39.1046 4.89543 40 6 40H42C43.1046 40 44 39.1046 44 38V10C44 8.89543 43.1046 8 42 8Z"
								fill="#E8853D"
								stroke="#E8853D"
								stroke-width="4"
								stroke-linejoin="round"
							/>
							<path
								d="M36 16H28V24H36V16Z"
								fill="#FFF"
								stroke="#FFF"
								stroke-width="4"
								stroke-linejoin="round"
							/>
							<path
								d="M12 32H36"
								stroke="#FFF"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
							<path
								d="M12 16H18"
								stroke="#FFF"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
							<path
								d="M12 24H18"
								stroke="#FFF"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>`,
	idx14: `<svg style="width:100%;height:100%;display:block"
						width="6.0747vw"
						height="6.0747vw"
						viewBox="0 0 48 48"
						fill="none"
					>
						<path
							d="M5 6H39C39 6 43 8 43 13C43 18 39 20 39 20H5C5 20 9 18 9 13C9 8 5 6 5 6Z"
							fill="none"
							stroke="#9CBF7A"
							stroke-width="4"
							stroke-linecap="round"
							stroke-linejoin="round"
						/>
						<path
							d="M43 28H9C9 28 5 30 5 35C5 40 9 42 9 42H43C43 42 39 40 39 35C39 30 43 28 43 28Z"
							fill="none"
							stroke="#9CBF7A"
							stroke-width="4"
							stroke-linecap="round"
							stroke-linejoin="round"
						/>
					</svg>`,
	idx13: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" class="icon-moon" viewBox="0 0 48 48" fill="none">
								<path d="M24.0033 4L29.2737 9.27038H38.7296V18.7263L44 23.9967L38.7296 29.2737V38.7296H29.2737L24.0033 44L18.7264 38.7296H9.27036V29.2737L4 23.9967L9.27036 18.7263V9.27038H18.7264L24.0033 4Z" fill="currentColor" stroke="currentColor" stroke-width="4" stroke-miterlimit="10" stroke-linecap="round" stroke-linejoin="round"/>
								<path d="M27 17C27 25 22 26 17 26C17 30 23.5 34 29 30C34.5 26 31 17 27 17Z" fill="#FFF" stroke="#FFF" stroke-width="4" stroke-miterlimit="10" stroke-linecap="round" stroke-linejoin="round"/>
							</svg>`,
	idx12: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" class="icon-sun" viewBox="0 0 48 48" fill="none">
							<path
								d="M24 37C31.1797 37 37 31.1797 37 24C37 16.8203 31.1797 11 24 11C16.8203 11 11 16.8203 11 24C11 31.1797 16.8203 37 24 37Z"
								fill="#fec553"
								stroke="#fec553"
								stroke-width="4"
								stroke-linejoin="round"
							/>
							<path
								d="M24 6C25.3807 6 26.5 4.88071 26.5 3.5C26.5 2.11929 25.3807 1 24 1C22.6193 1 21.5 2.11929 21.5 3.5C21.5 4.88071 22.6193 6 24 6Z"
								fill="#fec553"
							/>
							<path
								d="M38.5 12C39.8807 12 41 10.8807 41 9.5C41 8.11929 39.8807 7 38.5 7C37.1193 7 36 8.11929 36 9.5C36 10.8807 37.1193 12 38.5 12Z"
								fill="#fec553"
							/>
							<path
								d="M44.5 26.5C45.8807 26.5 47 25.3807 47 24C47 22.6193 45.8807 21.5 44.5 21.5C43.1193 21.5 42 22.6193 42 24C42 25.3807 43.1193 26.5 44.5 26.5Z"
								fill="#fec553"
							/>
							<path
								d="M38.5 41C39.8807 41 41 39.8807 41 38.5C41 37.1193 39.8807 36 38.5 36C37.1193 36 36 37.1193 36 38.5C36 39.8807 37.1193 41 38.5 41Z"
								fill="#fec553"
							/>
							<path
								d="M24 47C25.3807 47 26.5 45.8807 26.5 44.5C26.5 43.1193 25.3807 42 24 42C22.6193 42 21.5 43.1193 21.5 44.5C21.5 45.8807 22.6193 47 24 47Z"
								fill="#fec553"
							/>
							<path
								d="M9.5 41C10.8807 41 12 39.8807 12 38.5C12 37.1193 10.8807 36 9.5 36C8.11929 36 7 37.1193 7 38.5C7 39.8807 8.11929 41 9.5 41Z"
								fill="#fec553"
							/>
							<path
								d="M3.5 26.5C4.88071 26.5 6 25.3807 6 24C6 22.6193 4.88071 21.5 3.5 21.5C2.11929 21.5 1 22.6193 1 24C1 25.3807 2.11929 26.5 3.5 26.5Z"
								fill="#fec553"
							/>
							<path
								d="M9.5 12C10.8807 12 12 10.8807 12 9.5C12 8.11929 10.8807 7 9.5 7C8.11929 7 7 8.11929 7 9.5C7 10.8807 8.11929 12 9.5 12Z"
								fill="#fec553"
							/>
						</svg>`,
	idx11: `<svg style="width:100%;height:100%;display:block"
							width="6.0747vw"
							height="6.0747vw"
							viewBox="0 0 48 48"
							fill="none"
						>
							<path
								d="M23.9917 6H6V42H24"
								stroke="#ff5850"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
							<path
								d="M33 33L42 24L33 15"
								stroke="#ff5850"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
							<path
								d="M16 23.9917H42"
								stroke="#ff5850"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>`,
	idx9: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none">
								<path d="M36 4C31.0294 4 27 8.02944 27 13V44H33V21.4879C33.9383 21.8195 34.9481 22 36 22C39.4829 22 42.5038 20.0216 44 17.1272V8.8728C42.5038 5.97844 39.4829 4 36 4Z" fill="currentColor" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
								<path d="M12 4C16.9706 4 21 8.02944 21 13V44H15V21.4879C14.0617 21.8195 13.0519 22 12 22C8.51707 22 5.49623 20.0216 4 17.1272V8.8728C5.49623 5.97844 8.51707 4 12 4Z" fill="currentColor" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
								<path d="M15 13H14" stroke="#FFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
								<path d="M33 13H34" stroke="#FFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
							</svg>`,
	idx8: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none">
								<path d="M4 42L8.94118 30M32 42L27.0588 30M27.0588 30L25 25L18 8L11 25L8.94118 30M27.0588 30H8.94118" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
								<path d="M28 10L44 10" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
								<path d="M32 20L44 20" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
								<path d="M36 30L44 30" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
								<path d="M40 40H44" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
							</svg>`,
	idx7: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none">
								<path d="M10 6C10 4.89543 10.8954 4 12 4H40C41.1046 4 42 4.89543 42 6V42C42 43.1046 41.1046 44 40 44H12C10.8954 44 10 43.1046 10 42V6Z" fill="currentColor" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/>
								<path d="M34 6V42" stroke="#FFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
								<path d="M6 14H14" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
								<path d="M6 24H14" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
								<path d="M6 34H14" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
								<path d="M27 4H39" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
								<path d="M27 44H39" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
							</svg>`,
	idx6: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none">
										<path d="M18.2838 43.1713C14.9327 42.1736 11.9498 40.3213 9.58787 37.867C10.469 36.8227 11 35.4734 11 34.0001C11 30.6864 8.31371 28.0001 5 28.0001C4.79955 28.0001 4.60139 28.01 4.40599 28.0292C4.13979 26.7277 4 25.3803 4 24.0001C4 21.9095 4.32077 19.8938 4.91579 17.9995C4.94381 17.9999 4.97188 18.0001 5 18.0001C8.31371 18.0001 11 15.3138 11 12.0001C11 11.0488 10.7786 10.1493 10.3846 9.35011C12.6975 7.1995 15.5205 5.59002 18.6521 4.72314C19.6444 6.66819 21.6667 8.00013 24 8.00013C26.3333 8.00013 28.3556 6.66819 29.3479 4.72314C32.4795 5.59002 35.3025 7.1995 37.6154 9.35011C37.2214 10.1493 37 11.0488 37 12.0001C37 15.3138 39.6863 18.0001 43 18.0001C43.0281 18.0001 43.0562 17.9999 43.0842 17.9995C43.6792 19.8938 44 21.9095 44 24.0001C44 25.3803 43.8602 26.7277 43.594 28.0292C43.3986 28.01 43.2005 28.0001 43 28.0001C39.6863 28.0001 37 30.6864 37 34.0001C37 35.4734 37.531 36.8227 38.4121 37.867C36.0502 40.3213 33.0673 42.1736 29.7162 43.1713C28.9428 40.752 26.676 39.0001 24 39.0001C21.324 39.0001 19.0572 40.752 18.2838 43.1713Z" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/>
										<path d="M24 31C27.866 31 31 27.866 31 24C31 20.134 27.866 17 24 17C20.134 17 17 20.134 17 24C17 27.866 20.134 31 24 31Z" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/>
									</svg>`,
	idx5: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none">
										<path d="M8 44V4H31L40 14.5V44H8Z" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
										<path d="M32 14L26 16.9688V31.5" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
										<circle cx="20.5" cy="31.5" r="5.5" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
									</svg>`,
	idx4: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 32 32" fill="none">
										<path d="M16 2L28 9V23L16 30L4 23V9L16 2Z" fill="#7c8aa3" />
										<path d="M16 5L25 10.5V21.5L16 27L7 21.5V10.5L16 5Z" fill="#9fb0c9" />
										<path d="M16 9L18.2 13.8L23.3 14.4L19.5 17.9L20.5 23L16 20.3L11.5 23L12.5 17.9L8.7 14.4L13.8 13.8L16 9Z" fill="#fff" />
									</svg>`,
	idx3: `<svg style="width:100%;height:100%;display:block"
							class="add"
							width="5.608vw"
							height="5.608vw"
							viewBox="0 0 48 48"
							fill="none"
						>
							<path
								d="M24 44C35.0457 44 44 35.0457 44 24C44 12.9543 35.0457 4 24 4C12.9543 4 4 12.9543 4 24C4 35.0457 12.9543 44 24 44Z"
								fill="none"
								stroke="#333"
								stroke-width="4"
								stroke-linejoin="round"
							/>
							<path
								d="M24 16V32"
								stroke="#333"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
							<path
								d="M16 24L32 24"
								stroke="#333"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>`,
	idx2: `<svg style="width:100%;height:100%;display:block"
							class="email"
							width="5.608vw"
							height="5.608vw"
							viewBox="0 0 48 48"
							fill="none"
						>
							<path
								d="M4 39H44V24V9H24H4V24V39Z"
								fill="none"
								stroke="#333"
								stroke-width="4"
								stroke-linejoin="round"
							/>
							<path
								d="M4 9L24 24L44 9"
								stroke="#333"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
							<path
								d="M24 9H4V24"
								stroke="#333"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
							<path
								d="M44 24V9H24"
								stroke="#333"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>`,
	idx1: `<svg style="width:100%;height:100%;display:block"
							class="search"
							width="5.608vw"
							height="5.608vw"
							viewBox="0 0 48 48"
							fill="none"
						>
							<path
								d="M21 38C30.3888 38 38 30.3888 38 21C38 11.6112 30.3888 4 21 4C11.6112 4 4 11.6112 4 21C4 30.3888 11.6112 38 21 38Z"
								fill="none"
								stroke="#333"
								stroke-width="4"
								stroke-linejoin="round"
							/>
							<path
								d="M26.657 14.3431C25.2093 12.8954 23.2093 12 21.0001 12C18.791 12 16.791 12.8954 15.3433 14.3431"
								stroke="#333"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
							<path
								d="M33.2216 33.2217L41.7069 41.707"
								stroke="#333"
								stroke-width="4"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>`,
	sn1: `<svg style="width:100%;height:100%;display:block"
					width="5.608vw"
					height="5.608vw"
					viewBox="0 0 48 48"
					fill="none"
				>
					<path
						d="M24 30C27.3137 30 30 27.3137 30 24C30 20.6863 27.3137 18 24 18C20.6863 18 18 20.6863 18 24C18 27.3137 20.6863 30 24 30Z"
						fill="none"
						stroke="#7BA05B"
						stroke-width="3.2"
						stroke-linejoin="round"
					/>
					<path
						d="M40.5 19.5L43.5 24L40.5 28.5L35.7 29.4C35.2 30.7 34.5 31.9 33.6 32.9L34.9 37.7L30.4 40.2L26.8 37.4C25.6 37.9 24.3 38.2 23 38.2C21.7 38.2 20.4 37.9 19.2 37.4L15.6 40.2L11.1 37.7L12.4 32.9C11.5 31.9 10.8 30.7 10.3 29.4L5.5 28.5L2.5 24L5.5 19.5L10.3 18.6C10.8 17.3 11.5 16.1 12.4 15.1L11.1 10.3L15.6 7.8L19.2 10.6C20.4 10.1 21.7 9.8 23 9.8C24.3 9.8 25.6 10.1 26.8 10.6L30.4 7.8L34.9 10.3L33.6 15.1C34.5 16.1 35.2 17.3 35.7 18.6L40.5 19.5Z"
						fill="none"
						stroke="#7BA05B"
						stroke-width="3.2"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				</svg>`,
	np5: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none">
						<rect x="4" y="16" width="40" height="16" rx="3" stroke="currentColor" stroke-width="3.2"/>
						<path d="M10 20V28M18 20V28M26 20V28M34 20V28" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>
					</svg>`,
	np4: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none">
						<rect x="8" y="8" width="32" height="32" rx="4" stroke="currentColor" stroke-width="3.2"/>
						<path d="M14 20H34M14 28H28" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>
					</svg>`,
	np3: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none">
						<path d="M24 6C15.716 6 9 12.716 9 21C9 26.5 12 30.5 15 34C16.8 36 18 38 18 40H30C30 38 31.2 36 33 34C36 30.5 39 26.5 39 21C39 12.716 32.284 6 24 6Z" stroke="currentColor" stroke-width="3.2" stroke-linejoin="round"/>
						<path d="M19 44H29" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>
					</svg>`,
	np2: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none">
						<path d="M18.2838 43.1713C14.9327 42.1736 11.9498 40.3213 9.58787 37.867C10.469 36.8227 11 35.4734 11 34.0001C11 30.6864 8.31371 28.0001 5 28.0001C4.79955 28.0001 4.60139 28.01 4.40599 28.0292C4.13979 26.7277 4 25.3803 4 24.0001C4 21.9095 4.32077 19.8938 4.91579 17.9995C4.94381 17.9999 4.97188 18.0001 5 18.0001C8.31371 18.0001 11 15.3138 11 12.0001C11 11.0488 10.7786 10.1493 10.3846 9.35011C12.6975 7.1995 15.5205 5.59002 18.6521 4.72314C19.6444 6.66819 21.6667 8.00013 24 8.00013C26.3333 8.00013 28.3556 6.66819 29.3479 4.72314C32.4795 5.59002 35.3025 7.1995 37.6154 9.35011C37.2214 10.1493 37 11.0488 37 12.0001C37 15.3138 39.6863 18.0001 43 18.0001C43.0281 18.0001 43.0562 17.9999 43.0842 17.9995C43.6792 19.8938 44 21.9095 44 24.0001C44 25.3803 43.8602 26.7277 43.594 28.0292C43.3986 28.01 43.2005 28.0001 43 28.0001C39.6863 28.0001 37 30.6864 37 34.0001C37 35.4734 37.531 36.8227 38.4121 37.867C36.0502 40.3213 33.0673 42.1736 29.7162 43.1713C28.9428 40.752 26.676 39.0001 24 39.0001C21.324 39.0001 19.0572 40.752 18.2838 43.1713Z" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/>
						<path d="M24 31C27.866 31 31 27.866 31 24C31 20.134 27.866 17 24 17C20.134 17 17 20.134 17 24C17 27.866 20.134 31 24 31Z" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/>
					</svg>`,
	// 侧边栏「存储」：数据库圆柱，风格与 idx16 一致
	idx30: `<svg style="width:100%;height:100%;display:block" width="6.0747vw" height="6.0747vw" viewBox="0 0 48 48" fill="none">
						<path d="M6 9C6 7.34315 7.34315 6 9 6H34.2814L42 13.2065V39C42 40.6569 40.6569 42 39 42H9C7.34315 42 6 40.6569 6 39V9Z" fill="#7BA05B" stroke="#7BA05B" stroke-width="4" stroke-linejoin="round"/>
						<path fill-rule="evenodd" clip-rule="evenodd" d="M24.0083 6L24 13.3846C24 13.7245 23.5523 14 23 14H15C14.4477 14 14 13.7245 14 13.3846L14 6" fill="#FFF"/>
						<path d="M24.0083 6L24 13.3846C24 13.7245 23.5523 14 23 14H15C14.4477 14 14 13.7245 14 13.3846L14 6H24.0083Z" stroke="#FFF" stroke-width="4" stroke-linejoin="round"/>
						<path d="M9 6H34.2814" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
						<path d="M14 26H34" stroke="#FFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
						<path d="M14 34H24.0083" stroke="#FFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
					</svg>`,
	ng1: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none">
								<path
									d="M19 10V29C19 32.3 16.8 35 14 35C11.2 35 9 32.3 9 29C9 25.7 11.2 23 14 23C14.7 23 15.4 23.1 16 23.4V15L33 10V26C33 29.3 30.8 32 28 32C25.2 32 23 29.3 23 26C23 22.7 25.2 20 28 20C28.7 20 29.4 20.1 30 20.4V6L19 10Z"
									fill="currentColor"
								/>
							</svg>`,
	// 工具箱六工具图标（用户提供的 SVG，颜色 #4a76a8 → 主题绿）
	tb1: `<svg style="width:100%;height:100%;display:block" width="5.2vw" height="5.2vw" viewBox="0 0 48 48" fill="none">
						<path d="M4 34H44" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
						<path d="M42 39L21 5" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
						<path d="M6 39L27 5" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
					</svg>`,
	tb2: `<svg style="width:100%;height:100%;display:block" width="5.2vw" height="5.2vw" viewBox="0 0 48 48" fill="none">
						<path d="M23.9998 44.3332C34.1251 44.3332 42.3332 36.1251 42.3332 25.9999C42.3332 15.8747 34.1251 7.66656 23.9998 7.66656C13.8746 7.66656 5.6665 15.8747 5.6665 25.9999C5.6665 36.1251 13.8746 44.3332 23.9998 44.3332Z" fill="#7BA05B" stroke="#7BA05B" stroke-width="4" stroke-linejoin="round"/>
						<path d="M23.7594 15.3536L23.7582 26.3624L31.5305 34.1347" stroke="#FFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
						<path d="M4 9.00001L11 4.00001" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
						<path d="M44 9.00001L37 4.00001" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
					</svg>`,
	tb3: `<svg style="width:100%;height:100%;display:block" width="5.2vw" height="5.2vw" viewBox="0 0 48 48" fill="none">
						<path d="M7 37C7 29.2967 7 11 7 11C7 7.68629 9.68629 5 13 5H35V31C35 31 18.2326 31 13 31C9.7 31 7 33.6842 7 37Z" fill="#7BA05B" stroke="#7BA05B" stroke-width="4" stroke-linejoin="round"/>
						<path d="M35 31C35 31 14.1537 31 13 31C9.68629 31 7 33.6863 7 37C7 40.3137 9.68629 43 13 43C15.2091 43 25.8758 43 41 43V7" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
						<path d="M14 37H34" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
					</svg>`,
	tb4: `<svg style="width:100%;height:100%;display:block" width="5.2vw" height="5.2vw" viewBox="0 0 48 48" fill="none">
						<path d="M19 4H37L26 18H41L17 44L22 25H8L19 4Z" fill="#7BA05B" stroke="#7BA05B" stroke-width="4" stroke-linejoin="round"/>
					</svg>`,
	tb5: `<svg style="width:100%;height:100%;display:block" width="5.2vw" height="5.2vw" viewBox="0 0 48 48" fill="none">
						<path d="M28 32.5H42" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
						<path d="M28 41.5H42" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
						<path d="M6 13H22" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
						<path d="M14 5L14 21" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
						<path d="M42 5L6 41" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
					</svg>`,
	tb6: `<svg style="width:100%;height:100%;display:block" width="5.2vw" height="5.2vw" viewBox="0 0 48 48" fill="none">
						<path d="M10 38V44H38V38" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
						<path d="M38 20V14L30 4H10V20" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
						<path d="M28 4V14H38" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
						<rect x="4" y="20" width="40" height="18" rx="2" stroke="#7BA05B" stroke-width="4" stroke-linejoin="round"/>
						<path d="M21 25V33" stroke="#7BA05B" stroke-width="4" stroke-linecap="round"/>
						<path d="M10 25V33" stroke="#7BA05B" stroke-width="4" stroke-linecap="round"/>
						<path d="M32 33V25H37" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
						<path d="M32 30H37" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
						<path d="M10 25H13.5C14.8807 25 16 26.1193 16 27.5V27.5C16 28.8807 14.8807 30 13.5 30H10" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
						<path d="M21 25H23C25.2091 25 27 26.7909 27 29V29C27 31.2091 25.2091 33 23 33H21" stroke="#7BA05B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
						<path d="M16 12H20" stroke="#7BA05B" stroke-width="4" stroke-linecap="round"/>
					</svg>`,
	// ==================== 全局返回箭头（back-） ====================
	// 所有页面顶栏统一的返回左箭头：描边用 currentColor 跟随页面主题色
	// （浅色 = 深棕标题色，暗色 = 反白；dev 深色页由页面 color 直接给白）
	back: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M31 36L19 24L31 12" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
	// 主题切换第三态「奶牛猫」：猫脸（橙鼻主色由 currentColor 跟随）
	theme_cat: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M29.3444 30.4765C31.7481 29.977 33.9292 29.1108 35.6247 27.8391C38.5202 25.6676 40 22.3136 40 18.9999C40 16.6752 39.1187 14.505 37.5929 12.6668C36.7427 11.6425 39.2295 3.99989 37.02 5.02919C34.8105 6.05848 31.5708 8.33679 29.8726 7.83398C28.0545 7.29565 26.0733 6.99989 24 6.99989C22.1992 6.99989 20.4679 7.22301 18.8526 7.6344C16.5046 8.23237 14.2591 5.99989 12 5.02919C9.74086 4.05848 10.9736 11.9632 10.3026 12.7944C8.84119 14.6051 8 16.7288 8 18.9999C8 22.3136 9.79086 25.6676 12.6863 27.8391C14.6151 29.2857 17.034 30.2076 19.7401 30.6619" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M19.7397 30.6619C18.5812 31.937 18.002 33.1478 18.002 34.2944C18.002 35.441 18.002 38.3464 18.002 43.0106" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M29.3446 30.4766C30.4423 31.9174 30.9912 33.211 30.9912 34.3576C30.9912 35.5042 30.9912 38.3885 30.9912 43.0107" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M6 31.2155C6.89887 31.3254 7.56554 31.7387 8 32.4554C8.65169 33.5303 11.0742 37.518 13.8251 37.518C15.6591 37.518 17.0515 37.518 18.0024 37.518" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>`,
	// 列表右侧外链（方框 + 右上箭头），描边用 currentColor 跟随主题
	ab_link: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M28 8H40V20" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M40 8L24 24" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M36 27V38C36 40.2 34.2 42 32 42H10C7.8 42 6 40.2 6 38V16C6 13.8 7.8 12 10 12H21" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
	// 列表右侧 chevron（进入下一级）
	ab_chev: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M18 10L32 24L18 38" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
	// 微信图标：双气泡（绿）+ 白点
	ab_wechat: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M20 7C10.6 7 3 13.4 3 21.3C3 26 5.7 30.2 10 32.7L8.8 37.5L14.3 34.8C16.1 35.3 18 35.6 20 35.6C20.7 35.6 21.4 35.5 22.1 35.4C21.6 34.2 21.3 32.9 21.3 31.5C21.3 23.6 28.6 17.2 37.4 17.2C37.8 17.2 38.2 17.2 38.6 17.3C37.4 11.4 29.5 7 20 7Z" fill="#22C15E"/><path d="M45 31.8C45 25.2 38.6 20 30.6 20C22.6 20 16.2 25.2 16.2 31.8C16.2 38.4 22.6 43.6 30.6 43.6C32.2 43.6 33.8 43.4 35.2 43L39.8 45.4L38.8 41.2C42.4 39 45 35.7 45 31.8Z" fill="#2DC46A"/><circle cx="14" cy="19" r="1.8" fill="#FFF"/><circle cx="23" cy="19" r="1.8" fill="#FFF"/><circle cx="26" cy="30" r="1.6" fill="#FFF"/><circle cx="35" cy="30" r="1.6" fill="#FFF"/></svg>`,
	// 小红书图标：红色圆角方块 + 白色「书」意象（书页）
	ab_xhs: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><rect x="3" y="7" width="42" height="34" rx="8" fill="#FF2442"/><path d="M15 15H33M15 21H33M15 27H27" stroke="#FFF" stroke-width="3.4" stroke-linecap="round"/><path d="M15 33H23" stroke="#FFF" stroke-width="3.4" stroke-linecap="round"/></svg>`,
	// 微信搜一搜卡内的搜索放大镜
	ab_search: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><circle cx="20" cy="20" r="12" stroke="#8A8A8A" stroke-width="3.6"/><path d="M29 29L40 40" stroke="#8A8A8A" stroke-width="3.6" stroke-linecap="round"/></svg>`,
	// 装饰性二维码（固定点阵，非真实可扫码）
	ab_qr: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 100 100" fill="none"><rect width="100" height="100" fill="#fff"/><rect x="0" y="0" width="35" height="5" fill="#151515"/><rect x="0" y="5" width="5" height="5" fill="#151515"/><rect x="0" y="10" width="5" height="5" fill="#151515"/><rect x="0" y="15" width="5" height="5" fill="#151515"/><rect x="0" y="20" width="5" height="5" fill="#151515"/><rect x="0" y="25" width="5" height="5" fill="#151515"/><rect x="0" y="30" width="35" height="5" fill="#151515"/><rect x="0" y="35" width="5" height="5" fill="#151515"/><rect x="0" y="45" width="10" height="5" fill="#151515"/><rect x="0" y="50" width="40" height="5" fill="#151515"/><rect x="0" y="55" width="5" height="5" fill="#151515"/><rect x="0" y="60" width="5" height="5" fill="#151515"/><rect x="0" y="65" width="5" height="5" fill="#151515"/><rect x="0" y="70" width="5" height="5" fill="#151515"/><rect x="0" y="75" width="5" height="5" fill="#151515"/><rect x="0" y="80" width="35" height="5" fill="#151515"/><rect x="10" y="10" width="15" height="5" fill="#151515"/><rect x="10" y="15" width="15" height="5" fill="#151515"/><rect x="10" y="20" width="15" height="5" fill="#151515"/><rect x="10" y="35" width="20" height="5" fill="#151515"/><rect x="10" y="40" width="20" height="5" fill="#151515"/><rect x="10" y="60" width="15" height="5" fill="#151515"/><rect x="10" y="65" width="15" height="5" fill="#151515"/><rect x="10" y="70" width="15" height="5" fill="#151515"/><rect x="20" y="45" width="15" height="5" fill="#151515"/><rect x="30" y="5" width="5" height="5" fill="#151515"/><rect x="30" y="10" width="10" height="5" fill="#151515"/><rect x="30" y="15" width="5" height="5" fill="#151515"/><rect x="30" y="20" width="10" height="5" fill="#151515"/><rect x="30" y="25" width="10" height="5" fill="#151515"/><rect x="30" y="55" width="10" height="5" fill="#151515"/><rect x="30" y="60" width="5" height="5" fill="#151515"/><rect x="30" y="65" width="5" height="5" fill="#151515"/><rect x="30" y="70" width="5" height="5" fill="#151515"/><rect x="30" y="75" width="10" height="5" fill="#151515"/><rect x="35" y="40" width="5" height="5" fill="#151515"/><rect x="40" y="15" width="15" height="5" fill="#151515"/><rect x="40" y="60" width="20" height="5" fill="#151515"/><rect x="45" y="30" width="40" height="5" fill="#151515"/><rect x="45" y="40" width="5" height="5" fill="#151515"/><rect x="45" y="45" width="20" height="5" fill="#151515"/><rect x="45" y="50" width="5" height="5" fill="#151515"/><rect x="45" y="55" width="10" height="5" fill="#151515"/><rect x="45" y="70" width="5" height="5" fill="#151515"/><rect x="45" y="75" width="5" height="5" fill="#151515"/><rect x="50" y="0" width="35" height="5" fill="#151515"/><rect x="50" y="5" width="5" height="5" fill="#151515"/><rect x="50" y="10" width="5" height="5" fill="#151515"/><rect x="50" y="20" width="5" height="5" fill="#151515"/><rect x="50" y="25" width="5" height="5" fill="#151515"/><rect x="50" y="80" width="5" height="5" fill="#151515"/><rect x="55" y="50" width="5" height="5" fill="#151515"/><rect x="55" y="65" width="10" height="5" fill="#151515"/><rect x="60" y="10" width="15" height="5" fill="#151515"/><rect x="60" y="15" width="15" height="5" fill="#151515"/><rect x="60" y="20" width="15" height="5" fill="#151515"/><rect x="60" y="40" width="10" height="5" fill="#151515"/><rect x="60" y="75" width="10" height="5" fill="#151515"/><rect x="60" y="80" width="15" height="5" fill="#151515"/><rect x="65" y="50" width="10" height="5" fill="#151515"/><rect x="65" y="55" width="5" height="5" fill="#151515"/><rect x="65" y="60" width="5" height="5" fill="#151515"/><rect x="70" y="35" width="5" height="5" fill="#151515"/><rect x="70" y="45" width="5" height="5" fill="#151515"/><rect x="70" y="70" width="10" height="5" fill="#151515"/><rect x="75" y="55" width="10" height="5" fill="#151515"/><rect x="75" y="60" width="5" height="5" fill="#151515"/><rect x="75" y="65" width="10" height="5" fill="#151515"/><rect x="75" y="75" width="10" height="5" fill="#151515"/><rect x="80" y="5" width="5" height="5" fill="#151515"/><rect x="80" y="10" width="5" height="5" fill="#151515"/><rect x="80" y="15" width="5" height="5" fill="#151515"/><rect x="80" y="20" width="5" height="5" fill="#151515"/><rect x="80" y="25" width="5" height="5" fill="#151515"/><rect x="80" y="80" width="5" height="5" fill="#151515"/></svg>`,

	// ==================== 开发者模式页（dv-） ====================
	// 返回箭头：currentColor 跟随主题
	// 蓝卡内的芯片图标（自带浅蓝底 + 白线），固定配色不跟 currentColor
	dv_chip: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><rect x="4" y="4" width="40" height="40" rx="11" fill="#E8F0FC"/><rect x="14" y="14" width="20" height="20" rx="3" stroke="#3D5B86" stroke-width="2.6"/><path d="M19 9V14M29 9V14M19 34V39M29 34V39M9 19H14M9 29H14M34 19H39M34 29H39" stroke="#3D5B86" stroke-width="2.6" stroke-linecap="round"/></svg>`,
	// Tab：概览（滑杆设置样式）
	dv_overview: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M8 14H40M8 24H40M8 34H40" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="18" cy="14" r="4.6" fill="#141418" stroke="currentColor" stroke-width="2.6"/><circle cx="32" cy="24" r="4.6" fill="#141418" stroke="currentColor" stroke-width="2.6"/><circle cx="15" cy="34" r="4.6" fill="#141418" stroke="currentColor" stroke-width="2.6"/></svg>`,
	// Tab：设备（手机轮廓 + home 点）
	dv_device: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><rect x="13" y="5" width="22" height="38" rx="4.5" stroke="currentColor" stroke-width="3"/><path d="M20 10H28" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><circle cx="24" cy="38" r="1.9" fill="currentColor"/></svg>`,
	// Tab：系统（层叠结构，和处理器芯片图标区分开）
	dv_system: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M24 7L41 15.5L24 24L7 15.5L24 7Z" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M7 24L24 32.5L41 24" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 32.5L24 41L41 32.5" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
	// Tab：处理器（CPU 芯片带风扇叶片意象）
	dv_cpu: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><rect x="11" y="11" width="26" height="26" rx="4" stroke="currentColor" stroke-width="2.8"/><circle cx="24" cy="24" r="6.5" stroke="currentColor" stroke-width="2.4"/><circle cx="24" cy="24" r="1.8" fill="currentColor"/><path d="M17 5V11M31 5V11M17 37V43M31 37V43M5 17H11M5 31H11M37 17H43M37 31H43" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>`,
	// Tab：测试（锥形瓶 + 气泡，线条风格与其余 Tab 一致）
	dv_test: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M19 6H29" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M21 6V19L11.5 36.5C10.2 38.9 11.9 42 14.7 42H33.3C36.1 42 37.8 38.9 36.5 36.5L27 19V6" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M16.5 31H31.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><circle cx="22" cy="36" r="1.8" fill="currentColor"/><circle cx="27.5" cy="34.5" r="1.4" fill="currentColor"/></svg>`,

	// ==================== 测试列表（dt-，蓝色实心风格） ====================
	// 网格（屏幕测试 / 闪光灯 / 光线传感器）
	dt_grid: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><rect x="5" y="5" width="16" height="16" rx="2.5" fill="#4C8FE0"/><rect x="27" y="5" width="16" height="16" rx="2.5" fill="#4C8FE0"/><rect x="5" y="27" width="16" height="16" rx="2.5" fill="#4C8FE0"/><rect x="27" y="27" width="16" height="16" rx="2.5" fill="#4C8FE0"/></svg>`,
	// 手指触摸（触控采样率 / 振动 / 传感器数据）
	dt_touch: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M22 6C22 6 18 6 18 11V27C18 31 15 32 13 30C11 28 9 30 10 34C11 39 17 43 24 43C33 43 38 37 38 29V20C38 16 34 16 34 20V12C34 8 30 8 30 12V20C30 16 26 16 26 20V11C26 7 22 6 22 6Z" fill="#4C8FE0"/></svg>`,
	// 警告三角（坏点 / 扬声器 / 磁场）
	dt_warn: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M24 5C25 5 26 5.5 26.5 6L44 38C45 40 43.5 43 41 43H7C4.5 43 3 40 4 38L21.5 6C22 5.5 23 5 24 5Z" fill="#4C8FE0"/><path d="M24 16V29" stroke="#1C1C1E" stroke-width="4" stroke-linecap="round"/><circle cx="24" cy="36" r="2.4" fill="#1C1C1E"/></svg>`,
	// 显示器（更多测试）
	dt_monitor: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><rect x="4" y="7" width="40" height="28" rx="4" stroke="#4C8FE0" stroke-width="4"/><path d="M17 42H31M24 35V42" stroke="#4C8FE0" stroke-width="4" stroke-linecap="round"/></svg>`,
	// 频率曲线（CPU / GPU 频率）
	dt_freq: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><rect x="4" y="6" width="40" height="36" rx="4" fill="#E8F0FC"/><path d="M9 33L16 24L22 28L29 15L39 21" stroke="#4C8FE0" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="39" cy="21" r="3" fill="#4C8FE0"/></svg>`,
	dt_gpu: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><rect x="4" y="12" width="40" height="24" rx="4" fill="#E8F0FC"/><circle cx="17" cy="24" r="6" stroke="#4C8FE0" stroke-width="3.4"/><path d="M31 19h9M31 24h9M31 29h9" stroke="#4C8FE0" stroke-width="3.2" stroke-linecap="round"/></svg>`,
	// 列表右箭头（currentColor 跟随主题）
	dt_chev: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M18 10L32 24L18 38" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

	// ==================== 账号与安全页（ac-） ====================
	// 列表右侧细 chevron（参考截图：细描边、灰色，currentColor 控制颜色）
	ac_chev: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M19 11L31 24L19 37" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
	// 修改资料：白色铅笔（紫色圆角方块底由 CSS 渐变绘制）
	ac_edit: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 24 24" fill="none"><path d="M3 17.25V21H6.75L17.81 9.94L14.06 6.19L3 17.25ZM20.71 7.04C21.1 6.65 21.1 6.02 20.71 5.63L18.37 3.29C17.98 2.9 17.35 2.9 16.96 3.29L15.13 5.12L18.88 8.87L20.71 7.04Z" fill="#FFFFFF"/></svg>`,
	// 账号安全中心：白色盾牌 + 对勾
	ac_shield: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 24 24" fill="none"><path d="M12 1L3 5V11C3 16.55 6.84 21.74 12 23C17.16 21.74 21 16.55 21 11V5L12 1ZM10 17L6 13L7.41 11.59L10 14.17L16.59 7.58L18 9L10 17Z" fill="#FFFFFF"/></svg>`,
	// 隐私管理：白色眼睛
	ac_eye: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 24 24" fill="none"><path d="M12 4.5C7 4.5 2.73 7.61 1 12C2.73 16.39 7 19.5 12 19.5C17 19.5 21.27 16.39 23 12C21.27 7.61 17 4.5 12 4.5ZM12 17C9.24 17 7 14.76 7 12C7 9.24 9.24 7 12 7C14.76 7 17 9.24 17 12C17 14.76 14.76 17 12 17ZM12 9C10.34 9 9 10.34 9 12C9 13.66 10.34 15 12 15C13.66 15 15 13.66 15 12C15 10.34 13.66 9 12 9Z" fill="#FFFFFF"/></svg>`,
	// 登录设备管理：白色手机 + 显示器
	ac_devices: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 24 24" fill="none"><path d="M4 6H22V4H4C2.9 4 2 4.9 2 6V17H0V20H14V17H4V6ZM23 8H17C16.45 8 16 8.45 16 9V19C16 19.55 16.45 20 17 20H23C23.55 20 24 19.55 24 19V9C24 8.45 23.55 8 23 8ZM22 17H18V10H22V17Z" fill="#FFFFFF"/></svg>`,

	// ==================== 设置页（sg-，线条风格，颜色由 CSS 控制） ====================
	// 偏好设置：六边形 + 中心点
	sg_pref: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M24 5.5L39.5 14V34L24 42.5L8.5 34V14L24 5.5Z" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><circle cx="24" cy="24" r="5.6" stroke="currentColor" stroke-width="3"/></svg>`,
	// 通知与提醒：铃铛
	sg_bell: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M24 7A10 10 0 0 1 34 17V24.5L37.5 31H10.5L14 24.5V17A10 10 0 0 1 24 7Z" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M20 37.5A4 4 0 0 0 28 37.5" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`,
	// 启动与首页：房子
	sg_home: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M7.5 21.5L24 8L40.5 21.5" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 19.5V39H36V19.5" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 39V28H28V39" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>`,
	// 扩展管理：立方体
	sg_ext: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M24 6L40 15V33L24 42L8 33V15L24 6Z" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M8 15L24 24L40 15M24 24V42" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>`,
	// 音频输出：喇叭 + 声波
	sg_audio: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M7 19H14L23 12V36L14 29H7V19Z" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M30 18A9 9 0 0 1 30 30" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M36 13A16 16 0 0 1 36 35" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`,
	// 判定与校准：靶心
	sg_calib: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><circle cx="24" cy="24" r="15" stroke="currentColor" stroke-width="3"/><circle cx="24" cy="24" r="5.5" stroke="currentColor" stroke-width="3"/><path d="M24 3v6M24 39v6M3 24h6M39 24h6" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`,

	// ===== 消息（私信）页 =====
	// 系统通知头像里的白色小喇叭
	msg_speaker: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M7 19h8l12-9v28l-12-9H7z" fill="currentColor"/><path d="M32 17c3.2 4 3.2 10 0 14" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><path d="M38 12c5.6 6.6 5.6 17.4 0 24" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg>`,
	// 消息页顶栏：清理（扫帚）
	msg_clean: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M39 7L27 19" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/><path d="M26 16l8 8-4 10c-.6 1.6-2.2 2.6-3.9 2.4l-8-1c-1.7-.2-3-1.5-3.2-3.2l-1-8c-.2-1.7.8-3.3 2.4-3.9z" stroke="currentColor" stroke-width="3.2" stroke-linejoin="round"/><path d="M23 26l6 5M20 30l5 4.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>`,
	// 更多（竖排三点）
	msg_more: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><circle cx="24" cy="11" r="2.8" fill="currentColor"/><circle cx="24" cy="24" r="2.8" fill="currentColor"/><circle cx="24" cy="37" r="2.8" fill="currentColor"/></svg>`,
	// 对话页顶栏：返回箭头（←）
	msg_arrow_left: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M21 12L9 24l12 12" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 24h29" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>`,
	// 输入栏：表情
	msg_smile: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><circle cx="24" cy="24" r="17" stroke="currentColor" stroke-width="3"/><circle cx="17" cy="20" r="2.3" fill="currentColor"/><circle cx="31" cy="20" r="2.3" fill="currentColor"/><path d="M15.5 28c2.2 4 6 6 8.5 6s6.3-2 8.5-6" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`,
	// 输入栏左侧：图片（相册）
	msg_image: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><rect x="6" y="9" width="36" height="30" rx="6" stroke="currentColor" stroke-width="3"/><circle cx="17" cy="20" r="3.2" fill="currentColor"/><path d="M10 34l8.4-8.4c1.2-1.2 3.1-1.2 4.3 0l4.6 4.6 3-3c1.2-1.2 3.1-1.2 4.3 0L38 33" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
	// 输入栏右侧：加号
	msg_plus: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M24 10v28M10 24h28" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/></svg>`,
	// 会话搜索：放大镜
	msg_search: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><circle cx="21" cy="21" r="12" stroke="currentColor" stroke-width="3.2"/><path d="M30 30l9 9" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>`,

	// ===== MIDI 设备管理 / 调试 =====
	// 键盘
	mi_keyboard: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><rect x="5" y="11" width="38" height="26" rx="5" stroke="currentColor" stroke-width="3"/><g fill="currentColor"><rect x="11" y="17" width="4" height="4" rx="1"/><rect x="18" y="17" width="4" height="4" rx="1"/><rect x="25" y="17" width="4" height="4" rx="1"/><rect x="32" y="17" width="4" height="4" rx="1"/><rect x="11" y="24" width="4" height="4" rx="1"/><rect x="18" y="24" width="4" height="4" rx="1"/><rect x="25" y="24" width="4" height="4" rx="1"/><rect x="32" y="24" width="4" height="4" rx="1"/><rect x="15" y="30" width="18" height="3.6" rx="1.8"/></g></svg>`,
	// 调试（扳手）
	mi_wrench: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M31 7a9 9 0 0 0-8.6 12.2L8.5 33.1a2 2 0 0 0 0 2.8l3.6 3.6a2 2 0 0 0 2.8 0l13.9-13.9A9 9 0 0 0 40 16.5l-5.2 3-6.3-6.3 2.9-5.2A9 9 0 0 0 31 7z" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M14 34l4 4" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`,
	// 关闭 / 断开
	mi_close: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M12 12l24 24M36 12L12 36" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>`,
	// 连接（链环）
	mi_link: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M20.5 27.5l7-7" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M24 31l-3.2 3.2a6.4 6.4 0 0 1-9-9L15 22" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M24 17l3.2-3.2a6.4 6.4 0 0 1 9 9L33 26" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`,
	// 信息
	mi_info: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><circle cx="24" cy="24" r="17" fill="currentColor"/><circle cx="24" cy="15.5" r="2.4" fill="#fff"/><path d="M24 21.5v12" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/></svg>`,
	// 删除 / 忽略
	mi_trash: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M9 14h30M19 14V10a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v4M13 14l2 24a3 3 0 0 0 3 2.6h12a3 3 0 0 0 3-2.6l2-24M20 21v12M28 21v12" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
	// 刷新 / 重置
	mi_refresh: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M38 24a14 14 0 1 1-4.1-9.9" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><path d="M38 9v8h-8" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
	// 音符（调试页连接状态）
	mi_note: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M20 33V11l18-4v22" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><circle cx="16" cy="33" r="5" fill="currentColor"/><circle cx="34" cy="29" r="5" fill="currentColor"/></svg>`,
	// 手（请在 MIDI 键盘上弹奏提示）
	mi_hand: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><path d="M18 23V10a3 3 0 0 1 6 0v9M24 20V8a3 3 0 0 1 6 0v12M30 21V12a3 3 0 0 1 6 0v13c0 9-5 15-13 15h-2c-5 0-8-2-11-6l-5-8a3 3 0 0 1 5-3l4 4V21a3 3 0 0 1 6 0v2" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
	// 帮助（连接指南）
	mi_help: `<svg style="width:100%;height:100%;display:block" width="100%" height="100%" viewBox="0 0 48 48" fill="none"><circle cx="24" cy="24" r="17" fill="currentColor"/><path d="M18.5 19a5.8 5.8 0 1 1 8.8 5c-1.8 1-3.3 2.2-3.3 4.2" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="24" cy="34" r="2.2" fill="#fff"/></svg>`,
};

export default APP_SVGS;
