use std::time::Instant;

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Aim(pub f32, pub f32);

#[derive(Clone, Copy, Default, PartialEq)]
pub struct Pose {
    pub aim: Aim,
    breath: f32,
}

impl Pose {
    fn at(aim: Aim, age: f32) -> Self {
        let breath = 0.5 + 0.5 * (age * std::f32::consts::TAU / 7.6).cos();
        Self {
            aim,
            // Advance the breathing pose at its original visual resolution when the cursor rests.
            breath: (breath * 48.).round() / 48.,
        }
    }

    pub fn stance(self) -> Stance {
        let tilt = 4. * self.aim.0 - 1.1 * self.breath;
        let (sin, cos) = tilt.to_radians().sin_cos();
        let width = 1. + 0.01 * self.breath;
        let height = (1. - 0.013 * self.aim.1) * (1. - 0.02 * self.breath);
        Stance {
            xx: cos / width,
            xy: sin / width,
            yx: -sin / height,
            yy: cos / height,
        }
    }
}

pub struct Stance {
    xx: f32,
    xy: f32,
    yx: f32,
    yy: f32,
}

impl Stance {
    pub fn local(&self, px: f32, py: f32) -> (f32, f32) {
        let dx = px - 60.;
        let dy = py - 144.;
        (
            60. + self.xx * dx + self.xy * dy,
            144. + self.yx * dx + self.yy * dy,
        )
    }
}

pub struct Motion(Instant);

impl Default for Motion {
    fn default() -> Self {
        Self(Instant::now())
    }
}

impl Motion {
    pub fn pose(&self, aim: Aim, animate: bool) -> Pose {
        if animate {
            Pose::at(aim, self.0.elapsed().as_secs_f32())
        } else {
            Pose::default()
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn pose_uses_the_latest_aim_even_when_it_reverses_between_frames() {
        let motion = Motion::default();
        for aim in [Aim(-1., 0.), Aim(1., 0.), Aim(0.01, -0.02)] {
            assert_eq!(motion.pose(aim, true).aim, aim);
        }
        assert_eq!(motion.pose(Aim(1., 0.), false).aim, Aim::default());
    }
    #[test]
    fn shoulders_breathe_while_the_feet_stay_planted() {
        let exhale = Pose::at(Aim::default(), 0.).stance();
        let inhale = Pose::at(Aim::default(), 3.8).stance();
        assert_eq!(exhale.local(60., 144.), inhale.local(60., 144.));
        assert!((exhale.local(60., 92.).1 - inhale.local(60., 92.).1).abs() > 0.9);
    }
}
