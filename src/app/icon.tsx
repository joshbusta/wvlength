import { ImageResponse } from "next/og";

export const size = {
	width: 32,
	height: 32,
};

export const contentType = "image/png";

export default function Icon() {
	return new ImageResponse(
		(
			<div
				style={{
					width: "100%",
					height: "100%",
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
					borderRadius: 8,
					background: "linear-gradient(180deg, #FFB457 0%, #FF8A00 50%, #F44336 100%)",
				}}
			>
				{/* Vinyl disc */}
				<div
					style={{
						width: 22,
						height: 22,
						borderRadius: "50%",
						position: "relative",
						display: "flex",
						alignItems: "center",
						justifyContent: "center",
						background: "radial-gradient(circle at 50% 40%, rgba(255,255,255,0.2), rgba(255,255,255,0) 40%), linear-gradient(180deg, #FFEE58, #FF7043)",
					}}
				>
					{/* grooves */}
					<div style={{position: "absolute", inset: 3, borderRadius: "50%", border: "1px solid rgba(0,0,0,0.25)"}} />
					<div style={{position: "absolute", inset: 6, borderRadius: "50%", border: "1px solid rgba(0,0,0,0.2)"}} />
					<div style={{position: "absolute", inset: 9, borderRadius: "50%", border: "1px solid rgba(0,0,0,0.2)"}} />
					{/* center hole */}
					<div style={{position: "absolute", left: "50%", top: "50%", width: 4, height: 4, borderRadius: "50%", background: "rgba(0,0,0,0.55)", transform: "translate(-50%, -50%)"}} />
				</div>
			</div>
		),
		{
			...size,
		}
	);
} 